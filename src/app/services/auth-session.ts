import { inject, Injectable, signal } from '@angular/core';
import { LiveAdapter } from './live-adapter';

export interface LoginCredentials {
  username: string;
  password: string;
  clientId: string;
  clientSecret?: string;
}

export class AccessSessionError extends Error {
  constructor() { super('Sign in is required.'); }
}

interface Tokens { access: string; refresh?: string; expiresAt: number }
interface ClientContext { id: string; secret?: string }

@Injectable({providedIn: 'root'})
export class AuthSession {
  private readonly live = inject(LiveAdapter);
  private tokens?: Tokens;
  private client?: ClientContext;
  private refreshing?: Promise<void>;
  private generation = 0;
  readonly signedIn = signal(false);

  async signIn(credentials: LoginCredentials): Promise<void> {
    this.logout();
    const generation = this.generation;
    if (this.live.mode !== 'protected' || !this.live.configuration?.tokenUrl ||
        !credentials.username.trim() || !credentials.password || !credentials.clientId.trim()) {
      throw new AccessSessionError();
    }
    const client = { id: credentials.clientId, secret: credentials.clientSecret || undefined };
    const params = new URLSearchParams({
      grant_type: 'password', username: credentials.username, password: credentials.password,
      client_id: client.id,
    });
    if (client.secret) params.set('client_secret', client.secret);
    const tokens = await this.exchange(params);
    if (generation !== this.generation) throw new AccessSessionError();
    this.client = client;
    this.tokens = tokens;
    this.signedIn.set(true);
  }

  async authorization(): Promise<string | undefined> {
    if (this.live.mode === 'unrestricted') return undefined;
    if (this.live.mode !== 'protected' || !this.tokens || !this.client) throw new AccessSessionError();
    if (Date.now() + 30_000 >= this.tokens.expiresAt) {
      if (!this.refreshing) {
        const current = this.refresh();
        this.refreshing = current;
        void current.finally(() => {
          if (this.refreshing === current) this.refreshing = undefined;
        }).catch(() => undefined);
      }
      await this.refreshing;
    }
    if (!this.tokens) throw new AccessSessionError();
    return `Bearer ${this.tokens.access}`;
  }

  logout(): void {
    this.generation++;
    this.tokens = undefined;
    this.client = undefined;
    this.refreshing = undefined;
    this.signedIn.set(false);
  }

  private async refresh(): Promise<void> {
    const generation = this.generation;
    const refreshToken = this.tokens?.refresh;
    const client = this.client;
    if (!refreshToken || !client) {
      this.logout();
      throw new AccessSessionError();
    }
    const params = new URLSearchParams({
      grant_type: 'refresh_token', refresh_token: refreshToken, client_id: client.id,
    });
    if (client.secret) params.set('client_secret', client.secret);
    try {
      const renewed = await this.exchange(params);
      if (generation !== this.generation) throw new AccessSessionError();
      this.tokens = renewed;
    } catch {
      if (generation === this.generation) this.logout();
      throw new AccessSessionError();
    }
  }

  private async exchange(form: URLSearchParams): Promise<Tokens> {
    const endpoint = this.live.configuration?.tokenUrl;
    if (!endpoint) throw new AccessSessionError();
    try {
      const response = await fetch(endpoint, {
        method: 'POST', body: form, redirect: 'manual', credentials: 'omit',
        headers: {'Content-Type': 'application/x-www-form-urlencoded'},
      });
      if (!response.ok || response.type === 'opaqueredirect' || response.status >= 300) throw new AccessSessionError();
      const payload: unknown = await response.json();
      if (typeof payload !== 'object' || payload === null) throw new AccessSessionError();
      const {access_token, refresh_token, token_type, expires_in} = payload as Record<string, unknown>;
      if (token_type !== 'Bearer' || typeof access_token !== 'string' || !access_token ||
          typeof expires_in !== 'number' || !Number.isFinite(expires_in) || expires_in <= 0 ||
          (refresh_token !== undefined && (typeof refresh_token !== 'string' || !refresh_token))) {
        throw new AccessSessionError();
      }
      return {access: access_token, refresh: refresh_token as string | undefined,
        expiresAt: Date.now() + expires_in * 1000};
    } catch {
      throw new AccessSessionError();
    }
  }
}

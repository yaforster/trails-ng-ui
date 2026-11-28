import { Injectable } from '@angular/core';
import { accessMode, discoveryRequest } from '../shared/mapper/capabilities';
import { serviceEndpoint } from '../shared/util/service-endpoint';
import type { Access } from '../shared/domain/workspace';

@Injectable({providedIn: 'root'})
export class LiveAdapter {
  mode: Access = 'unrestricted';
  configuration: {service: string; tokenUrl?: string} = {service: 'http://localhost:8082'};
  async discover(): Promise<Access> {
    const anonymous: RequestInit = { credentials: 'omit', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(8000) };
    try {
      const config = await fetch('trails.conf', anonymous);
      if (!config.ok) return 'blocked';
      const lines = (await config.text()).split(/\r?\n/).map(line => line.trim()).filter(line => line && !line.startsWith('#'));
      const match = lines.length === 1 && /^TRAILS_SERVICE_LOCATION=(.+)$/.exec(lines[0]);
      if (!match) return 'blocked';
      const response = await fetch(serviceEndpoint(match[1], location.origin, discoveryRequest().url), anonymous);
      this.mode = response.ok ? accessMode(await response.json()) : 'blocked';
      return this.mode;
    } catch { return 'blocked'; }
  }
}

import { inject, Injectable } from '@angular/core';
import type { Deployment } from '../generated/hateoas/types.gen';
import { ApiTransport } from './api-transport';

@Injectable({providedIn: 'root'})
export class DeploymentReport {
  private readonly api = inject(ApiTransport);

  async report(href: string, version: string, localTime: string): Promise<void> {
    const date = new Date(localTime);
    if (!href || !version.trim() || !localTime || !Number.isFinite(date.getTime())) throw new Error('Enter a version and valid date and time.');
    await this.api.request<Deployment>({href, method: 'PUT', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({version: version.trim(), deployedAt: date.toISOString()})});
  }
}

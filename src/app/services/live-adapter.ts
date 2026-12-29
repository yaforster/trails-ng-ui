import { Injectable } from '@angular/core';
import { capabilitiesAreValid, discoveryRequest } from '../shared/mapper/capabilities';
import { serviceEndpoint } from '../shared/util/service-endpoint';
import type { Capability } from '../generated/hateoas/types.gen';

@Injectable({providedIn: 'root'})
export class LiveAdapter {
  available = false;
  configuration?: {service: string};
  capabilities: Capability[] = [];
  discoveryFailureStatus?: number;
  private discoveryGeneration = 0;
  private initialDiscovery?: Promise<boolean>;

  ensureAvailable(): Promise<boolean> {
    if (this.available) return Promise.resolve(true);
    if (!this.initialDiscovery) {
      const discovery = this.discover();
      this.initialDiscovery = discovery;
      void discovery.finally(() => {
        if (this.initialDiscovery === discovery) this.initialDiscovery = undefined;
      });
    }
    return this.initialDiscovery;
  }

  async discover(): Promise<boolean> {
    const generation = ++this.discoveryGeneration;
    this.available = false;
    this.configuration = undefined;
    this.capabilities = [];
    this.discoveryFailureStatus = undefined;
    const anonymous: RequestInit = { credentials: 'omit', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(8000) };
    try {
      const config = await fetch(new URL('trails.conf', document.baseURI).href, anonymous);
      if (!config.ok) return false;
      const lines = (await config.text()).split(/\r?\n/).map(line => line.trim()).filter(line => line && !line.startsWith('#'));
      const entries = new Map<string, string>();
      for (const line of lines) {
        const match = /^([A-Z_]+)=(.*)$/.exec(line);
        if (!match) return false;
        if (match[1] !== 'TRAILS_SERVICE_LOCATION') continue;
        if (entries.has(match[1])) return false;
        entries.set(match[1], match[2].trim());
      }
      const service = entries.get('TRAILS_SERVICE_LOCATION');
      if (!service) return false;
      const endpoint = serviceEndpoint(service, location.origin, discoveryRequest().url);
      const response = await fetch(endpoint, anonymous);
      if (!response.ok) {
        if (generation === this.discoveryGeneration) this.discoveryFailureStatus = response.status;
        return false;
      }
      const capabilities: unknown = await response.json();
      if (!capabilitiesAreValid(capabilities)) return false;
      if (generation !== this.discoveryGeneration) return this.available;
      this.capabilities = capabilities;
      this.configuration = {service: new URL(service, location.origin).href};
      this.available = true;
      return true;
    } catch { return false; }
  }
}

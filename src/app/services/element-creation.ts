import { inject, Injectable } from '@angular/core';
import type { ElementDefinition, PersistedElement } from '../generated/hateoas/types.gen';
import { ApiTransport } from './api-transport';

@Injectable({ providedIn: 'root' })
export class ElementCreation {
  private readonly api = inject(ApiTransport);

  async create(application: number, stage: number, definition: ElementDefinition): Promise<PersistedElement> {
    const response = await this.api.request<PersistedElement>({
      path: `/api/applications/${application}/stages/${stage}/elements`,
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(definition),
    });
    if (!response.data.id) throw new Error('The server did not return the created element ID.');
    return response.data;
  }

  async upload(href: string, file: File): Promise<void> {
    const body = new FormData();
    body.append('file', file);
    await this.api.request({ href, method: 'PUT', body, headers: { Accept: 'application/json' } });
  }
}

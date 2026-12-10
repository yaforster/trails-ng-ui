import { inject, Injectable } from '@angular/core';
import type { ElementDefinition, ListElementsData, PagedElement, PersistedElement } from '../generated/hateoas/types.gen';
import { ApiTransport } from './api-transport';

const elementCollectionEndpoint = '/api/applications/{applicationId}/stages/{stageId}/elements' satisfies ListElementsData['url'];

@Injectable({ providedIn: 'root' })
export class ElementCreation {
  private readonly api = inject(ApiTransport);

  async creationLink(application: number, stage: number, signal: AbortSignal): Promise<string> {
    this.requireContext(application, stage);
    const path = this.collectionPath(application, stage);
    const {data} = await this.api.request<PagedElement>({path: `${path}?page=0&size=1&includeRetired=true`, signal});
    const link = data._links?.['create'];
    if (!link?.href || (link.method && link.method.toUpperCase() !== 'PUT')) {
      throw new Error('Element creation is unavailable for this stage.');
    }
    return link.href;
  }

  async create(href: string, definition: ElementDefinition): Promise<PersistedElement> {
    if (!href) throw new Error('The server did not offer element creation.');
    const response = await this.api.request<PersistedElement>({
      href,
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(definition),
    });
    if (!response.data.id) throw new Error('The server did not return the created element ID.');
    return response.data;
  }

  private collectionPath(application: number, stage: number): string {
    return elementCollectionEndpoint.replace('{applicationId}', String(application)).replace('{stageId}', String(stage));
  }

  private requireContext(application: number, stage: number): void {
    if (![application, stage].every(id => Number.isSafeInteger(id) && id > 0)) throw new Error('Invalid element context.');
  }

  async upload(href: string, file: File): Promise<void> {
    const body = new FormData();
    body.append('file', file);
    await this.api.request({ href, method: 'PUT', body, headers: { Accept: 'application/json' } });
  }
}

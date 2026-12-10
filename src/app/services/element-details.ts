import { inject, Injectable } from '@angular/core';
import type { Element, ElementDefinition, GetElementData } from '../generated/hateoas/types.gen';
import { ApiTransport } from './api-transport';

const elementEndpoint = '/api/applications/{applicationId}/stages/{stageId}/elements/{elementId}' satisfies GetElementData['url'];

export interface ElementDetailsData {
  element: Element;
  screenshot?: Blob;
  screenshotFailed: boolean;
}

@Injectable({ providedIn: 'root' })
export class ElementDetailsService {
  private readonly api = inject(ApiTransport);

  async update(element: Element, definition: ElementDefinition): Promise<void> {
    const link = element._links?.['update'];
    if (!link?.href || (link.method && link.method.toUpperCase() !== 'PUT')) throw new Error('Editing is unavailable.');
    await this.api.request({href: link.href, method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(definition)});
  }

  async load(applicationId: number, stageId: number, elementId: number,
             signal: AbortSignal): Promise<ElementDetailsData> {
    const element = await this.loadElement(applicationId, stageId, elementId, signal);
    const screenshotHref = element._links?.['screenshot']?.href;
    if (!screenshotHref) return { element, screenshotFailed: false };

    try {
      const screenshot = (await this.api.request<Blob>({
        href: screenshotHref,
        response: 'blob',
        signal,
      })).data;
      return screenshot.size > 0
        ? { element, screenshot, screenshotFailed: false }
        : { element, screenshotFailed: false };
    } catch (error) {
      if (signal.aborted) throw error;
      return { element, screenshotFailed: true };
    }
  }

  private async loadElement(applicationId: number, stageId: number, elementId: number,
                            signal: AbortSignal): Promise<Element> {
    if (![applicationId, stageId, elementId].every(id => Number.isSafeInteger(id) && id > 0)) {
      throw new Error('A valid application, stage, and element are required.');
    }
    const query = new URLSearchParams({ includeRetired: 'true' });
    const path = elementEndpoint
      .replace('{applicationId}', String(applicationId))
      .replace('{stageId}', String(stageId))
      .replace('{elementId}', String(elementId)) + `?${query}`;
    const response = await this.api.request<Element>({ path, signal });
    if (response.data.id !== elementId) throw new Error('The server returned another element.');
    return response.data;
  }
}

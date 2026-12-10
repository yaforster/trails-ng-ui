import { inject, Injectable } from '@angular/core';
import type { Application, Stage } from '../generated/hateoas/types.gen';
import { ApiTransport } from './api-transport';

@Injectable({providedIn: 'root'})
export class ContextCreation {
  private readonly api = inject(ApiTransport);

  async create(href: string, label: string, url?: string): Promise<Application | Stage> {
    if (!href || !label.trim() || (url !== undefined && !url.trim())) throw new Error('Complete the required fields.');
    const body = url === undefined ? {label: label.trim()} : {label: label.trim(), url: url.trim()};
    return (await this.api.request<Application | Stage>({href, method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)})).data;
  }
}

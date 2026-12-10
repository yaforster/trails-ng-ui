import { inject, Injectable } from '@angular/core';
import type { DatabaseDeletionResult } from '../generated/hateoas/types.gen';
import type { CatalogueRow } from './catalogue-workspace';
import { ApiTransport } from './api-transport';

export type CatalogueAction = 'retire' | 'restore' | 'transport';

@Injectable({ providedIn: 'root' })
export class CatalogueActions {
  private readonly api = inject(ApiTransport);

  available(row: CatalogueRow, action: CatalogueAction): boolean {
    return !!this.operationHref(row, action) || action === 'transport' && !!row._links?.['self']?.href;
  }

  async prepare(row: CatalogueRow, action: CatalogueAction): Promise<CatalogueRow> {
    if (this.operationHref(row, action) || action !== 'transport') return row;
    const href = row._links?.['self']?.href;
    if (!href) throw new Error('The API did not advertise permission for this action.');
    const { data } = await this.api.request<CatalogueRow>({href});
    if (data.id !== row.id || !this.operationHref(data, action)) {
      throw new Error('The API did not advertise permission for this action.');
    }
    return data;
  }

  async execute(row: CatalogueRow, action: CatalogueAction, targetStageId?: number): Promise<void> {
    let href = this.operationHref(row, action);
    if (!href) throw new Error('The API did not advertise permission for this action.');
    const method = action === 'retire' ? 'DELETE' : 'POST';
    const linkMethod = row._links?.[this.relation(action)]?.method;
    if (linkMethod && linkMethod.toUpperCase() !== method) throw new Error('The API advertised an unsupported operation method.');
    if (action === 'transport') {
      if (!Number.isSafeInteger(targetStageId) || targetStageId! < 1) {
        throw new Error('Select a target stage.');
      }
      href = this.withTargetStage(href, targetStageId!);
    }
    const response = await this.api.request<DatabaseDeletionResult | {id?: number}>({
      href, method,
    });
    if (action === 'transport') {
      const copied = response.data;
      if (response.status !== 201 || !copied || !('id' in copied) || typeof copied.id !== 'number' || !Number.isSafeInteger(copied.id) || copied.id < 1)
        throw new Error('The server did not confirm the copied record.');
    } else if (!response.data || !('deletionResult' in response.data) || response.data.deletionResult !== true) {
      throw new Error('The server could not complete the requested change.');
    }
  }

  private operationHref(row: CatalogueRow, action: CatalogueAction): string | undefined {
    return row._links?.[this.relation(action)]?.href;
  }

  private relation(action: CatalogueAction): string {
    return action === 'retire' ? 'delete' : action === 'transport' ? 'promote' : 'restore';
  }

  private withTargetStage(href: string, targetStageId: number): string {
    const untemplated = href.replace(/\{\?targetStageId\}/g, '').replace(/\{&targetStageId\}/g, '');
    const [path, query = ''] = untemplated.split('?');
    const params = new URLSearchParams(query);
    params.set('targetStageId', String(targetStageId));
    return `${path}?${params}`;
  }
}

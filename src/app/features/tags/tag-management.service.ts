import { inject, Injectable } from '@angular/core';
import type { PagedTag, PagedTagTestPlan, TagDefinition, TagResource, TagReferences } from '../../generated/hateoas/types.gen';
import { ApiTransport } from '../../services/api-transport';

const PAGE_SIZE = 100;

export interface TagQuery {
  includeRetired: boolean;
  search: string;
}

@Injectable({ providedIn: 'root' })
export class TagManagement {
  private readonly api = inject(ApiTransport);

  async list(query: TagQuery): Promise<TagResource[]> {
    const records: TagResource[] = [];
    for (let page = 0; ; page++) {
      const params = new URLSearchParams({ page: String(page), size: String(PAGE_SIZE) });
      if (query.includeRetired) params.set('includeRetired', 'true');
      if (query.search.trim()) params.set('search', query.search.trim());
      const result = await this.api.request<PagedTag>({ path: `/api/tags?${params}` });
      const totalPages = result.data.totalPages;
      if (!Array.isArray(result.data.items) || !Number.isSafeInteger(totalPages) || totalPages === undefined ||
          totalPages < 0 || totalPages === 0 && result.data.items.length > 0) {
        throw new Error('The server returned an invalid tag page.');
      }
      records.push(...result.data.items);
      if (totalPages === 0 || page + 1 >= totalPages) return records;
    }
  }

  async save(tagId: number | null, definition: TagDefinition): Promise<TagResource> {
    const path = tagId === null ? '/api/tags' : `/api/tags/${this.requireId(tagId)}`;
    const response = await this.api.request<TagResource>({
      path, method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(definition),
    });
    return response.data;
  }

  async retire(tagId: number): Promise<void> {
    await this.api.request<void>({ path: `/api/tags/${this.requireId(tagId)}`, method: 'DELETE' });
  }

  async restore(tagId: number): Promise<void> {
    await this.api.request<void>({ path: `/api/tags/${this.requireId(tagId)}/restore`, method: 'POST' });
  }

  async affectedPlans(tagId: number): Promise<PagedTagTestPlan['items']> {
    const plans: NonNullable<PagedTagTestPlan['items']> = [];
    for (let page = 0; ; page++) {
      const params = new URLSearchParams({ page: String(page), size: String(PAGE_SIZE) });
      const result = await this.api.request<PagedTagTestPlan>({
        path: `/api/tags/${this.requireId(tagId)}/testPlans?${params}`,
      });
      const totalPages = result.data.totalPages;
      if (!Array.isArray(result.data.items) || !Number.isSafeInteger(totalPages) || totalPages === undefined ||
          totalPages < 0 || totalPages === 0 && result.data.items.length > 0) {
        throw new Error('The server returned an invalid tag assignment page.');
      }
      plans.push(...result.data.items);
      if (totalPages === 0 || page + 1 >= totalPages) return plans;
    }
  }

  async assign(applicationId: number, stageId: number, testPlanId: number, tagIds: number[]): Promise<TagReferences> {
    const path = `/api/applications/${this.requireId(applicationId)}/stages/${this.requireId(stageId)}` +
      `/testPlans/${this.requireId(testPlanId)}/tags`;
    const result = await this.api.request<TagReferences>({
      path, method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tagIds: [...new Set(tagIds)].sort((a, b) => a - b) }),
    });
    return result.data;
  }

  private requireId(id: number): number {
    if (!Number.isSafeInteger(id) || id < 1) throw new Error('A positive tag ID is required.');
    return id;
  }
}

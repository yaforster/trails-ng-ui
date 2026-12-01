import { inject, Injectable } from '@angular/core';
import { ApiTransport } from './api-transport';
import type { ActionResult, ActionResultChain, PersistedTestRunResult, TestPathResult, TestSetResult } from '../generated/hateoas/types.gen';

export interface ResultAction { data: ActionResult; screenshot?: Blob; screenshotFailed?: boolean }
export interface ResultPath { data: TestPathResult; actions: ResultAction[] }
export interface ResultSet { data: TestSetResult; paths: ResultPath[] }
export interface ResultDetails { run: PersistedTestRunResult; sets: ResultSet[] }
type Linked = { _links?: Record<string, { href?: string }> };
type Page<T> = { items?: T[]; page?: number; totalPages?: number };

@Injectable({ providedIn: 'root' })
export class ResultDetailsService {
  private readonly api = inject(ApiTransport);

  async print(href: string): Promise<Blob> {
    const response = await this.api.request<Blob>({ href, response: 'blob', headers: { Accept: 'application/pdf' } });
    if (response.contentType?.split(';')[0].trim().toLowerCase() !== 'application/pdf' || !response.data.size) {
      throw new Error('Invalid PDF response');
    }
    return response.data;
  }

  async load(application: number, stage: number, runId: number): Promise<ResultDetails> {
    const base = `/api/testruns/${application}/${stage}/${runId}`;
    const run = (await this.api.request<PersistedTestRunResult>({ path: base })).data;
    const sets = await this.pages<TestSetResult>(this.link(run, 'testSets', base + '/browsers'));
    return { run, sets: await Promise.all(sets.map(set => this.loadSet(set, base))) };
  }

  private async loadSet(data: TestSetResult, base: string): Promise<ResultSet> {
    if (!data.id) throw new Error('Missing browser result ID');
    const paths = await this.pages<TestPathResult>(this.link(data, 'paths', `${base}/browsers/${data.id}/paths`));
    return { data, paths: await Promise.all(paths.map(path => this.loadPath(path, base, data.id!))) };
  }

  private async loadPath(data: TestPathResult, base: string, setId: number): Promise<ResultPath> {
    if (!data.id) throw new Error('Missing path result ID');
    const chain = await this.get<ActionResultChain>(this.link(data, 'actionResults',
      `${base}/browsers/${setId}/paths/${data.id}/actions/chain`));
    if (!Array.isArray(chain.items)) throw new Error('Missing action results');
    return { data, actions: await Promise.all(chain.items.map(action => this.loadAction(action))) };
  }

  private async loadAction(data: ActionResult): Promise<ResultAction> {
    const href = data._links?.['screenshot']?.href;
    if (!href) return { data };
    try {
      const screenshot = (await this.api.request<Blob>({ href, response: 'blob' })).data;
      return screenshot.size ? { data, screenshot } : { data };
    } catch {
      return { data, screenshotFailed: true };
    }
  }

  private link(value: Linked, relation: string, fallback: string): string {
    return value._links?.[relation]?.href ?? fallback;
  }

  private async get<T>(href: string): Promise<T> {
    return (await this.api.request<T>({ href })).data;
  }

  private async pages<T>(href: string): Promise<T[]> {
    const items: T[] = [];
    for (let page = 0; ; page++) {
      const url = new URL(href, 'http://placeholder.invalid');
      url.searchParams.set('page', String(page));
      url.searchParams.set('size', '100');
      const target = url.origin === 'http://placeholder.invalid' ? url.pathname + url.search : url.href;
      const result = await this.get<Page<T>>(target);
      if (!Array.isArray(result.items) || result.page !== page || !Number.isInteger(result.totalPages) ||
          result.totalPages! < 0 || page > 0 && page >= result.totalPages!) throw new Error('Invalid pagination');
      items.push(...result.items);
      if (page + 1 >= result.totalPages!) return items;
    }
  }
}

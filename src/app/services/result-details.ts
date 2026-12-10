import { inject, Injectable } from '@angular/core';
import { ApiTransport } from './api-transport';
import type {
  ActionResult, ActionResultChain, GetTestRunData, ListActionResultsChainInTestPathData,
  ListBrowserResultsData, ListPathResultsInTestSetData, PersistedTestRunResult, TestPathResult, TestSetResult,
} from '../generated/hateoas/types.gen';

export interface ResultAction { data: ActionResult; screenshot?: Blob; screenshotFailed?: boolean }
export interface ResultPath { data: TestPathResult; actions: ResultAction[] }
export interface ResultSet { data: TestSetResult; paths: ResultPath[] }
export interface ResultDetails { run: PersistedTestRunResult; sets: ResultSet[] }
type Linked = { _links?: Record<string, { href?: string }> };
type Page<T> = { items?: T[]; page?: number; totalPages?: number };
type RunScope = { applicationId: number; stageId: number; testRunId: number };

const endpoints = {
  run: '/api/testruns/{applicationId}/{stageId}/{testRunId}',
  browsers: '/api/testruns/{applicationId}/{stageId}/{testRunId}/browsers',
  paths: '/api/testruns/{applicationId}/{stageId}/{testRunId}/browsers/{testSetResultId}/paths',
  actions: '/api/testruns/{applicationId}/{stageId}/{testRunId}/browsers/{testSetResultId}/paths/{pathResultId}/actions/chain',
} satisfies {
  run: GetTestRunData['url'];
  browsers: ListBrowserResultsData['url'];
  paths: ListPathResultsInTestSetData['url'];
  actions: ListActionResultsChainInTestPathData['url'];
};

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
    const scope = { applicationId: application, stageId: stage, testRunId: runId };
    this.requireValidScope(scope);
    const run = (await this.api.request<PersistedTestRunResult>({ path: this.runPath(scope) })).data;
    const browserResults = this.bindRunScope(endpoints.browsers, scope);
    const sets = await this.pages<TestSetResult>(this.link(run, 'testSets', browserResults));
    return { run, sets: await Promise.all(sets.map(set => this.loadSet(set, scope))) };
  }

  private async loadSet(data: TestSetResult, scope: RunScope): Promise<ResultSet> {
    if (!this.isResourceId(data.id)) throw new Error('Missing browser result ID');
    const pathResults = this.bindSetScope(endpoints.paths, scope, data.id);
    const paths = await this.pages<TestPathResult>(this.link(data, 'paths', pathResults));
    return { data, paths: await Promise.all(paths.map(path => this.loadPath(path, scope, data.id!))) };
  }

  private async loadPath(data: TestPathResult, scope: RunScope, setId: number): Promise<ResultPath> {
    if (!this.isResourceId(data.id)) throw new Error('Missing path result ID');
    const actionChain = this.bindPathScope(endpoints.actions, scope, setId, data.id);
    const chain = await this.get<ActionResultChain>(this.link(data, 'actionResults', actionChain));
    if (!Array.isArray(chain.items)) throw new Error('Missing action results');
    return { data, actions: await Promise.all(chain.items.map(action => this.loadAction(action))) };
  }

  private async loadAction(data: ActionResult): Promise<ResultAction> {
    const href = data._links?.['screenshot']?.href;
    if (!href) return { data };
    try {
      const screenshot = (await this.api.request<Blob>({ href, response: 'blob' })).data;
      return screenshot.size ? { data, screenshot } : { data, screenshotFailed: true };
    } catch {
      return { data, screenshotFailed: true };
    }
  }

  private link(value: Linked, relation: string, fallback: string): string {
    return value._links?.[relation]?.href ?? fallback;
  }

  private runPath(scope: RunScope): string {
    return this.bindRunScope(endpoints.run, scope);
  }

  private bindRunScope(path: string, scope: RunScope): string {
    return path.replace('{applicationId}', String(scope.applicationId))
      .replace('{stageId}', String(scope.stageId))
      .replace('{testRunId}', String(scope.testRunId));
  }

  private bindSetScope(path: string, scope: RunScope, setId: number): string {
    return this.bindRunScope(path, scope).replace('{testSetResultId}', String(setId));
  }

  private bindPathScope(path: string, scope: RunScope, setId: number, pathId: number): string {
    return this.bindSetScope(path, scope, setId).replace('{pathResultId}', String(pathId));
  }

  private requireValidScope(scope: RunScope): void {
    if (![scope.applicationId, scope.stageId, scope.testRunId].every(this.isResourceId)) {
      throw new Error('A valid application, stage, and test run are required.');
    }
  }

  private isResourceId(value: number | undefined): value is number {
    return Number.isSafeInteger(value) && value! > 0;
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

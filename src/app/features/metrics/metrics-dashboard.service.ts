import { Injectable, inject, signal } from '@angular/core';
import type { Deployment, GetTestPlanData, GetTestRunHistoryData, ListDeploymentsData,
  PagedDeployment, PagedTestRunHistory, TestPlan } from '../../generated/hateoas';
import { ApiTransport } from '../../services/api-transport';
import { assembleMetrics } from './metrics-dashboard.mapper';
import type { MetricsDashboardState, MetricsSelection } from './metrics.models';

const PAGE_SIZE = 100;
const INITIAL: MetricsDashboardState = { loading: false, data: null, error: null };

@Injectable({ providedIn: 'root' })
export class MetricsDashboardService {
  private readonly api = inject(ApiTransport);
  private generation = 0;
  private activeRequest: AbortController | null = null;
  readonly state = signal<MetricsDashboardState>(INITIAL);

  async load(selection: MetricsSelection): Promise<void> {
    const generation = ++this.generation;
    this.activeRequest?.abort();
    const controller = new AbortController();
    this.activeRequest = controller;
    this.state.set({ loading: true, data: null, error: null });
    try {
      const [plan, historyResult, deploymentResult] = await Promise.all([
        this.fetchPlan(selection, controller.signal),
        this.fetchAllHistory(selection, controller.signal),
        this.fetchAllDeployments(selection, controller.signal),
      ]);
      if (generation !== this.generation) return;
      this.state.set({ loading: false, error: null, data: assembleMetrics(
        selection, plan, historyResult, deploymentResult.items, deploymentResult.warning) });
    } catch {
      if (generation !== this.generation) return;
      this.state.set({ loading: false, data: null, error: 'Metrics could not be loaded. Please try again.' });
    }
  }

  clear(): void {
    ++this.generation;
    this.activeRequest?.abort();
    this.activeRequest = null;
    this.state.set(INITIAL);
  }

  private async fetchPlan(selection: MetricsSelection, signal: AbortSignal): Promise<TestPlan | null> {
    const endpoint: GetTestPlanData['url'] = '/api/applications/{applicationId}/stages/{stageId}/testPlans/{testPlanId}';
    try {
      const path = endpoint.replace('{applicationId}', String(selection.applicationId))
        .replace('{stageId}', String(selection.stageId)).replace('{testPlanId}', String(selection.testPlanId));
      return (await this.api.request<TestPlan>({ path: `${path}?includeRetired=true`, signal })).data;
    } catch { return null; }
  }

  private async fetchAllHistory(selection: MetricsSelection, signal: AbortSignal): Promise<PagedTestRunHistory[]> {
    const endpoint: GetTestRunHistoryData['url'] = '/api/applications/{applicationId}/stages/{stageId}/testPlans/{testPlanId}/metrics/history';
    const pages: PagedTestRunHistory[] = [];
    for (let page = 0; ; page++) {
      const path = historyPath(endpoint, selection, page);
      const result = await this.api.request<PagedTestRunHistory>({ path, signal });
      validatePage(result.data, page);
      pages.push(result.data);
      if (page + 1 >= result.data.totalPages!) return pages;
    }
  }

  private async fetchAllDeployments(selection: MetricsSelection, signal: AbortSignal): Promise<{ items: Deployment[]; warning: boolean }> {
    const endpoint: ListDeploymentsData['url'] = '/api/applications/{applicationId}/stages/{stageId}/deployments';
    const items: Deployment[] = [];
    try {
      for (let page = 0; ; page++) {
        const path = deploymentPath(endpoint, selection, page);
        const result = await this.api.request<PagedDeployment>({ path, signal });
        validatePage(result.data, page);
        items.push(...(result.data.items ?? []));
        if (page + 1 >= result.data.totalPages!) return { items, warning: false };
      }
    } catch (error) {
      if (signal.aborted) throw error;
      return { items: [], warning: true };
    }
  }
}

function validatePage(page: { page?: number; size?: number; totalPages?: number; totalElements?: number; items?: unknown }, requestedPage: number): void {
  if (!Array.isArray(page.items) || page.page !== requestedPage ||
      !Number.isSafeInteger(page.size) || page.size! <= 0 ||
      !Number.isSafeInteger(page.totalPages) || page.totalPages! < 0 ||
      !Number.isSafeInteger(page.totalElements) || page.totalElements! < 0 ||
      page.totalPages === 0 && (page.totalElements !== 0 || requestedPage !== 0) ||
      page.totalPages! > 0 && requestedPage >= page.totalPages!) {
    throw new Error('The metrics endpoint returned invalid pagination metadata.');
  }
}

function historyPath(endpoint: GetTestRunHistoryData['url'], selection: MetricsSelection, page: number): string {
  return endpoint.replace('{applicationId}', String(selection.applicationId))
    .replace('{stageId}', String(selection.stageId)).replace('{testPlanId}', String(selection.testPlanId))
    + `?page=${page}&size=${PAGE_SIZE}`;
}

function deploymentPath(endpoint: ListDeploymentsData['url'], selection: MetricsSelection, page: number): string {
  return endpoint.replace('{applicationId}', String(selection.applicationId))
    .replace('{stageId}', String(selection.stageId)) + `?page=${page}&size=${PAGE_SIZE}`;
}

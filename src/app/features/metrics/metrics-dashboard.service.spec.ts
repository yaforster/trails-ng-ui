import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { ApiTransport } from '../../services/api-transport';
import { MetricsDashboardService } from './metrics-dashboard.service';

const selection = { applicationId: 1, stageId: 2, testPlanId: 32 };
const response = (data: unknown) => ({ data, status: 200, contentType: 'application/json' });

function createService(request: ReturnType<typeof vi.fn>) {
  TestBed.configureTestingModule({ providers: [
    MetricsDashboardService,
    { provide: ApiTransport, useValue: { request } },
  ] });
  return TestBed.inject(MetricsDashboardService);
}

it('loads every history page, deduplicates runs, and surfaces deployment failure as a partial warning', async () => {
  const request = vi.fn(async ({ path }: { path: string }) => {
    if (path.includes('/metrics/history?page=0')) return response({ page: 0, totalPages: 2, totalElements: 3, size: 2, items: [
      { id: 8, label: 'Older run', indicator: 'SUCCESS', timestamp: '2026-01-01T00:00:00Z' },
      { id: 9, label: 'Newest run', indicator: 'FAILURE', timestamp: '2026-01-02T00:00:00Z' },
    ] });
    if (path.includes('/metrics/history?page=1')) return response({ page: 1, totalPages: 2, totalElements: 3, size: 2, items: [
      { id: 9, label: 'Newest run', indicator: 'FAILURE', timestamp: '2026-01-02T00:00:00Z' },
      { id: 10, label: 'Partial run', indicator: 'PARTIAL_SUCCESS', timestamp: '2026-01-03T00:00:00Z' },
    ] });
    if (path.includes('/deployments')) throw new Error('deployment unavailable');
    return response({ label: 'Checkout plan' });
  });
  const service = createService(request);
  await service.load(selection);
  const data = service.state().data!;
  const loadedEveryHistoryPage = request.mock.calls.some(([request]) =>
    request.path.endsWith('metrics/history?page=1&size=100'));
  expect({ planLabel: data.planLabel, runIds: data.runs.map(run => run.id), recentRunId: data.recentRuns[0].id,
    deploymentWarning: data.deploymentWarning, loadedEveryHistoryPage }).toEqual({
    planLabel: 'Checkout plan', runIds: [8, 9, 10], recentRunId: 10,
    deploymentWarning: true, loadedEveryHistoryPage: true,
  });
});

it('ignores a stale response after a newer selection has loaded', async () => {
  let resolveFirst!: (value: ReturnType<typeof response>) => void;
  const firstPlan = new Promise<ReturnType<typeof response>>(resolve => { resolveFirst = resolve; });
  const request = vi.fn(({ path }: { path: string; signal?: AbortSignal }) => {
    if (path.includes('/testPlans/32?')) return firstPlan;
    if (path.includes('/metrics/history')) return Promise.resolve(response({ page: 0, totalPages: 0, totalElements: 0, size: 100, items: [] }));
    if (path.includes('/deployments')) return Promise.resolve(response({ page: 0, totalPages: 0, totalElements: 0, size: 100, items: [] }));
    if (path.includes('/testPlans/33?')) return Promise.resolve(response({ label: 'Second plan' }));
    return Promise.resolve(response({ label: 'Unexpected' }));
  });
  const service = createService(request);
  const staleLoad = service.load(selection);
  await service.load({ ...selection, testPlanId: 33 });
  resolveFirst(response({ label: 'First plan' }));
  await staleLoad;
  expect(service.state().data?.planLabel).toBe('Second plan');
});

it('reports history failure while retaining no misleading partial dashboard', async () => {
  const request = vi.fn(async ({ path }: { path: string }) => {
    if (path.includes('/metrics/history')) throw new Error('history unavailable');
    if (path.includes('/deployments')) return response({ items: [] });
    return response({ label: 'Plan' });
  });
  const service = createService(request);
  await service.load(selection);
  expect({ error: service.state().error, dashboard: service.state().data }).toEqual({
    error: 'Metrics could not be loaded. Please try again.', dashboard: null,
  });
});

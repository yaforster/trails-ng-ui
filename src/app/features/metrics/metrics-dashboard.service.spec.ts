import { TestBed } from "@angular/core/testing";
import { expect, it, vi } from "vitest";
import { ApiTransport } from "../../services/api-transport";
import { MetricsDashboardService } from "./metrics-dashboard.service";

const selection = { applicationId: 1, stageId: 2, testPlanId: 32 };

it("loads every history page, deduplicates runs, and surfaces deployment failure as a partial warning — data plan label equals Checkout plan", async () => {
  const request = vi.fn(async ({ path }: { path: string }) => {
    if (path.includes("/metrics/history?page=0"))
      return {
        data: {
          page: 0,
          totalPages: 2,
          totalElements: 3,
          size: 2,
          items: [
            {
              id: 8,
              label: "Older run",
              indicator: "SUCCESS",
              timestamp: "2026-01-01T00:00:00Z",
            },
            {
              id: 9,
              label: "Newest run",
              indicator: "FAILURE",
              timestamp: "2026-01-02T00:00:00Z",
            },
          ],
        },
        status: 200,
        contentType: "application/json",
      };
    if (path.includes("/metrics/history?page=1"))
      return {
        data: {
          page: 1,
          totalPages: 2,
          totalElements: 3,
          size: 2,
          items: [
            {
              id: 9,
              label: "Newest run",
              indicator: "FAILURE",
              timestamp: "2026-01-02T00:00:00Z",
            },
            {
              id: 10,
              label: "Partial run",
              indicator: "PARTIAL_SUCCESS",
              timestamp: "2026-01-03T00:00:00Z",
            },
          ],
        },
        status: 200,
        contentType: "application/json",
      };
    if (path.includes("/deployments"))
      throw new Error("deployment unavailable");
    return {
      data: { label: "Checkout plan" },
      status: 200,
      contentType: "application/json",
    };
  });
  TestBed.configureTestingModule({
    providers: [
      MetricsDashboardService,
      { provide: ApiTransport, useValue: { request } },
    ],
  });
  const service = TestBed.inject(MetricsDashboardService);

  await service.load(selection);
  const data = service.state().data!;
  expect(data.planLabel).toEqual("Checkout plan");
});

it("loads every history page, deduplicates runs, and surfaces deployment failure as a partial warning — map result equals 3 entries", async () => {
  const request = vi.fn(async ({ path }: { path: string }) => {
    if (path.includes("/metrics/history?page=0"))
      return {
        data: {
          page: 0,
          totalPages: 2,
          totalElements: 3,
          size: 2,
          items: [
            {
              id: 8,
              label: "Older run",
              indicator: "SUCCESS",
              timestamp: "2026-01-01T00:00:00Z",
            },
            {
              id: 9,
              label: "Newest run",
              indicator: "FAILURE",
              timestamp: "2026-01-02T00:00:00Z",
            },
          ],
        },
        status: 200,
        contentType: "application/json",
      };
    if (path.includes("/metrics/history?page=1"))
      return {
        data: {
          page: 1,
          totalPages: 2,
          totalElements: 3,
          size: 2,
          items: [
            {
              id: 9,
              label: "Newest run",
              indicator: "FAILURE",
              timestamp: "2026-01-02T00:00:00Z",
            },
            {
              id: 10,
              label: "Partial run",
              indicator: "PARTIAL_SUCCESS",
              timestamp: "2026-01-03T00:00:00Z",
            },
          ],
        },
        status: 200,
        contentType: "application/json",
      };
    if (path.includes("/deployments"))
      throw new Error("deployment unavailable");
    return {
      data: { label: "Checkout plan" },
      status: 200,
      contentType: "application/json",
    };
  });
  TestBed.configureTestingModule({
    providers: [
      MetricsDashboardService,
      { provide: ApiTransport, useValue: { request } },
    ],
  });
  const service = TestBed.inject(MetricsDashboardService);

  await service.load(selection);
  const data = service.state().data!;
  expect(data.runs.map((run) => run.id)).toEqual([8, 9, 10]);
});

it("loads every history page, deduplicates runs, and surfaces deployment failure as a partial warning — data recent runs[0] id equals 10", async () => {
  const request = vi.fn(async ({ path }: { path: string }) => {
    if (path.includes("/metrics/history?page=0"))
      return {
        data: {
          page: 0,
          totalPages: 2,
          totalElements: 3,
          size: 2,
          items: [
            {
              id: 8,
              label: "Older run",
              indicator: "SUCCESS",
              timestamp: "2026-01-01T00:00:00Z",
            },
            {
              id: 9,
              label: "Newest run",
              indicator: "FAILURE",
              timestamp: "2026-01-02T00:00:00Z",
            },
          ],
        },
        status: 200,
        contentType: "application/json",
      };
    if (path.includes("/metrics/history?page=1"))
      return {
        data: {
          page: 1,
          totalPages: 2,
          totalElements: 3,
          size: 2,
          items: [
            {
              id: 9,
              label: "Newest run",
              indicator: "FAILURE",
              timestamp: "2026-01-02T00:00:00Z",
            },
            {
              id: 10,
              label: "Partial run",
              indicator: "PARTIAL_SUCCESS",
              timestamp: "2026-01-03T00:00:00Z",
            },
          ],
        },
        status: 200,
        contentType: "application/json",
      };
    if (path.includes("/deployments"))
      throw new Error("deployment unavailable");
    return {
      data: { label: "Checkout plan" },
      status: 200,
      contentType: "application/json",
    };
  });
  TestBed.configureTestingModule({
    providers: [
      MetricsDashboardService,
      { provide: ApiTransport, useValue: { request } },
    ],
  });
  const service = TestBed.inject(MetricsDashboardService);

  await service.load(selection);
  const data = service.state().data!;
  expect(data.recentRuns[0].id).toEqual(10);
});

it("loads every history page, deduplicates runs, and surfaces deployment failure as a partial warning — data deployment warning equals true", async () => {
  const request = vi.fn(async ({ path }: { path: string }) => {
    if (path.includes("/metrics/history?page=0"))
      return {
        data: {
          page: 0,
          totalPages: 2,
          totalElements: 3,
          size: 2,
          items: [
            {
              id: 8,
              label: "Older run",
              indicator: "SUCCESS",
              timestamp: "2026-01-01T00:00:00Z",
            },
            {
              id: 9,
              label: "Newest run",
              indicator: "FAILURE",
              timestamp: "2026-01-02T00:00:00Z",
            },
          ],
        },
        status: 200,
        contentType: "application/json",
      };
    if (path.includes("/metrics/history?page=1"))
      return {
        data: {
          page: 1,
          totalPages: 2,
          totalElements: 3,
          size: 2,
          items: [
            {
              id: 9,
              label: "Newest run",
              indicator: "FAILURE",
              timestamp: "2026-01-02T00:00:00Z",
            },
            {
              id: 10,
              label: "Partial run",
              indicator: "PARTIAL_SUCCESS",
              timestamp: "2026-01-03T00:00:00Z",
            },
          ],
        },
        status: 200,
        contentType: "application/json",
      };
    if (path.includes("/deployments"))
      throw new Error("deployment unavailable");
    return {
      data: { label: "Checkout plan" },
      status: 200,
      contentType: "application/json",
    };
  });
  TestBed.configureTestingModule({
    providers: [
      MetricsDashboardService,
      { provide: ApiTransport, useValue: { request } },
    ],
  });
  const service = TestBed.inject(MetricsDashboardService);

  await service.load(selection);
  const data = service.state().data!;
  expect(data.deploymentWarning).toEqual(true);
});

it("loads every history page, deduplicates runs, and surfaces deployment failure as a partial warning — loaded every history page equals true", async () => {
  const request = vi.fn(async ({ path }: { path: string }) => {
    if (path.includes("/metrics/history?page=0"))
      return {
        data: {
          page: 0,
          totalPages: 2,
          totalElements: 3,
          size: 2,
          items: [
            {
              id: 8,
              label: "Older run",
              indicator: "SUCCESS",
              timestamp: "2026-01-01T00:00:00Z",
            },
            {
              id: 9,
              label: "Newest run",
              indicator: "FAILURE",
              timestamp: "2026-01-02T00:00:00Z",
            },
          ],
        },
        status: 200,
        contentType: "application/json",
      };
    if (path.includes("/metrics/history?page=1"))
      return {
        data: {
          page: 1,
          totalPages: 2,
          totalElements: 3,
          size: 2,
          items: [
            {
              id: 9,
              label: "Newest run",
              indicator: "FAILURE",
              timestamp: "2026-01-02T00:00:00Z",
            },
            {
              id: 10,
              label: "Partial run",
              indicator: "PARTIAL_SUCCESS",
              timestamp: "2026-01-03T00:00:00Z",
            },
          ],
        },
        status: 200,
        contentType: "application/json",
      };
    if (path.includes("/deployments"))
      throw new Error("deployment unavailable");
    return {
      data: { label: "Checkout plan" },
      status: 200,
      contentType: "application/json",
    };
  });
  TestBed.configureTestingModule({
    providers: [
      MetricsDashboardService,
      { provide: ApiTransport, useValue: { request } },
    ],
  });
  const service = TestBed.inject(MetricsDashboardService);

  await service.load(selection);

  const loadedEveryHistoryPage = request.mock.calls.some(([request]) =>
    request.path.endsWith("metrics/history?page=1&size=100"),
  );
  expect(loadedEveryHistoryPage).toEqual(true);
});

it("ignores a stale response after a newer selection has loaded", async () => {
  let resolveFirst!: (value: { data: unknown; status: number; contentType: string }) => void;
  const firstPlan = new Promise<{ data: unknown; status: number; contentType: string }>((resolve) => {
    resolveFirst = resolve;
  });
  const request = vi.fn(({ path }: { path: string; signal?: AbortSignal }) => {
    if (path.includes("/testPlans/32?")) return firstPlan;
    if (path.includes("/metrics/history"))
      return Promise.resolve({
        data: {
          page: 0,
          totalPages: 0,
          totalElements: 0,
          size: 100,
          items: [],
        },
        status: 200,
        contentType: "application/json",
      });
    if (path.includes("/deployments"))
      return Promise.resolve({
        data: {
          page: 0,
          totalPages: 0,
          totalElements: 0,
          size: 100,
          items: [],
        },
        status: 200,
        contentType: "application/json",
      });
    if (path.includes("/testPlans/33?"))
      return Promise.resolve({
        data: { label: "Second plan" },
        status: 200,
        contentType: "application/json",
      });
    return Promise.resolve({
      data: { label: "Unexpected" },
      status: 200,
      contentType: "application/json",
    });
  });
  TestBed.configureTestingModule({
    providers: [
      MetricsDashboardService,
      { provide: ApiTransport, useValue: { request } },
    ],
  });
  const service = TestBed.inject(MetricsDashboardService);

  const staleLoad = service.load(selection);
  await service.load({ ...selection, testPlanId: 33 });
  resolveFirst({
    data: { label: "First plan" },
    status: 200,
    contentType: "application/json",
  });
  await staleLoad;
  expect(service.state().data?.planLabel).toBe("Second plan");
});

it("reports history failure while retaining no misleading partial dashboard — service state error equals Metrics could not be loaded. Please try again.", async () => {
  const request = vi.fn(async ({ path }: { path: string }) => {
    if (path.includes("/metrics/history"))
      throw new Error("history unavailable");
    if (path.includes("/deployments"))
      return {
        data: { items: [] },
        status: 200,
        contentType: "application/json",
      };
    return {
      data: { label: "Plan" },
      status: 200,
      contentType: "application/json",
    };
  });
  TestBed.configureTestingModule({
    providers: [
      MetricsDashboardService,
      { provide: ApiTransport, useValue: { request } },
    ],
  });
  const service = TestBed.inject(MetricsDashboardService);

  await service.load(selection);
  expect(service.state().error).toEqual(
    "Metrics could not be loaded. Please try again.",
  );
});

it("reports history failure while retaining no misleading partial dashboard — service state data equals", async () => {
  const request = vi.fn(async ({ path }: { path: string }) => {
    if (path.includes("/metrics/history"))
      throw new Error("history unavailable");
    if (path.includes("/deployments"))
      return {
        data: { items: [] },
        status: 200,
        contentType: "application/json",
      };
    return {
      data: { label: "Plan" },
      status: 200,
      contentType: "application/json",
    };
  });
  TestBed.configureTestingModule({
    providers: [
      MetricsDashboardService,
      { provide: ApiTransport, useValue: { request } },
    ],
  });
  const service = TestBed.inject(MetricsDashboardService);

  await service.load(selection);
  expect(service.state().data).toEqual(null);
});

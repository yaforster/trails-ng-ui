import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, expect, it, vi } from 'vitest';
import { routes } from '../../app.routes';
import { DataManagement } from '../../services/data-management';
import { LiveAdapter } from '../../services/live-adapter';
import { ResultDetailsService } from '../../services/result-details';
import { MetricsDashboardService } from './metrics-dashboard.service';
import type { MetricsDashboardState } from './metrics.models';

afterEach(() => vi.unstubAllGlobals());

it('opens metrics for the selected test plan and links a recent run to its result — requested selection equals application id 1, stage id 2, test plan id 32', async () => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const state = signal<MetricsDashboardState>({
    loading: false,
    error: null,
    data: {
      selection: { applicationId: 1, stageId: 2, testPlanId: 32 },
      planLabel: 'Checkout',
      runs: [],
      deployments: [],
      activity: [],
      timeline: [],
      resultCounts: [],
      deploymentWarning: false,
      recentRuns: [{ id: 42, timestamp: '2026-01-01T00:00:00Z', label: 'Run 42' }],
      totalRuns: 1,
    },
  });
  const load = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      { provide: LiveAdapter, useValue: { ensureAvailable: async () => true } },
      {
        provide: DataManagement,
        useValue: {
          applicationCatalogue: async () => ({ records: [{ id: 1 }], creationHref: null }),
          stageCatalogue: async () => ({ records: [{ id: 2 }], creationHref: null }),
          testPlanCatalogue: async () => ({
            records: [{ id: 32, label: 'Checkout', retired: false }],
            creationHref: '/api/test-plans',
          }),
        },
      },
      { provide: MetricsDashboardService, useValue: { state, load, clear: vi.fn() } },
      { provide: ResultDetailsService, useValue: { load: async () => ({ run: {}, sets: [] }) } },
    ],
  });
  const harness = await RouterTestingHarness.create('/data/applications/1/stages/2/plans');
  let button: HTMLButtonElement | null = null;
  await vi.waitFor(() => {
    harness.detectChanges();
    button =
      harness.routeNativeElement?.querySelector(
        'button[aria-label="View statistics for test plan 32"]',
      ) ?? null;
    if (!button) {
      throw new Error('The selected test plan statistics action has not rendered yet.');
    }
  });
  button!.click();
  await vi.waitFor(() => {
    if (TestBed.inject(Router).url !== '/metrics?applicationId=1&stageId=2&testPlanId=32') {
      throw new Error('The metrics route has not loaded yet.');
    }
  });
  await harness.fixture.whenStable();
  harness.detectChanges();
  const requestedSelection = load.mock.calls[0][0];
  const resultLink = harness.routeNativeElement?.querySelector<HTMLAnchorElement>('.recent-run a');
    resultLink!.click();
  await vi.waitFor(() => {
    if (TestBed.inject(Router).url !== '/test-results/1/2/42') {
      throw new Error('The selected result route has not loaded yet.');
    }
  });

  expect(requestedSelection).toEqual({ applicationId: 1, stageId: 2, testPlanId: 32 });
});

it('opens metrics for the selected test plan and links a recent run to its result — result href equals /test-results/1/2/42', async () => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const state = signal<MetricsDashboardState>({
    loading: false,
    error: null,
    data: {
      selection: { applicationId: 1, stageId: 2, testPlanId: 32 },
      planLabel: 'Checkout',
      runs: [],
      deployments: [],
      activity: [],
      timeline: [],
      resultCounts: [],
      deploymentWarning: false,
      recentRuns: [{ id: 42, timestamp: '2026-01-01T00:00:00Z', label: 'Run 42' }],
      totalRuns: 1,
    },
  });
  const load = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      { provide: LiveAdapter, useValue: { ensureAvailable: async () => true } },
      {
        provide: DataManagement,
        useValue: {
          applicationCatalogue: async () => ({ records: [{ id: 1 }], creationHref: null }),
          stageCatalogue: async () => ({ records: [{ id: 2 }], creationHref: null }),
          testPlanCatalogue: async () => ({
            records: [{ id: 32, label: 'Checkout', retired: false }],
            creationHref: '/api/test-plans',
          }),
        },
      },
      { provide: MetricsDashboardService, useValue: { state, load, clear: vi.fn() } },
      { provide: ResultDetailsService, useValue: { load: async () => ({ run: {}, sets: [] }) } },
    ],
  });
  const harness = await RouterTestingHarness.create('/data/applications/1/stages/2/plans');
  let button: HTMLButtonElement | null = null;
  await vi.waitFor(() => {
    harness.detectChanges();
    button =
      harness.routeNativeElement?.querySelector(
        'button[aria-label="View statistics for test plan 32"]',
      ) ?? null;
    if (!button) {
      throw new Error('The selected test plan statistics action has not rendered yet.');
    }
  });
  button!.click();
  await vi.waitFor(() => {
    if (TestBed.inject(Router).url !== '/metrics?applicationId=1&stageId=2&testPlanId=32') {
      throw new Error('The metrics route has not loaded yet.');
    }
  });
  await harness.fixture.whenStable();
  harness.detectChanges();

  const resultLink = harness.routeNativeElement?.querySelector<HTMLAnchorElement>('.recent-run a');
  const resultHref = resultLink?.getAttribute('href');
  resultLink!.click();
  await vi.waitFor(() => {
    if (TestBed.inject(Router).url !== '/test-results/1/2/42') {
      throw new Error('The selected result route has not loaded yet.');
    }
  });

  expect(resultHref).toEqual('/test-results/1/2/42');
});

it('opens metrics for the selected test plan and links a recent run to its result — result route equals /test-results/1/2/42', async () => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const state = signal<MetricsDashboardState>({
    loading: false,
    error: null,
    data: {
      selection: { applicationId: 1, stageId: 2, testPlanId: 32 },
      planLabel: 'Checkout',
      runs: [],
      deployments: [],
      activity: [],
      timeline: [],
      resultCounts: [],
      deploymentWarning: false,
      recentRuns: [{ id: 42, timestamp: '2026-01-01T00:00:00Z', label: 'Run 42' }],
      totalRuns: 1,
    },
  });
  const load = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      { provide: LiveAdapter, useValue: { ensureAvailable: async () => true } },
      {
        provide: DataManagement,
        useValue: {
          applicationCatalogue: async () => ({ records: [{ id: 1 }], creationHref: null }),
          stageCatalogue: async () => ({ records: [{ id: 2 }], creationHref: null }),
          testPlanCatalogue: async () => ({
            records: [{ id: 32, label: 'Checkout', retired: false }],
            creationHref: '/api/test-plans',
          }),
        },
      },
      { provide: MetricsDashboardService, useValue: { state, load, clear: vi.fn() } },
      { provide: ResultDetailsService, useValue: { load: async () => ({ run: {}, sets: [] }) } },
    ],
  });
  const harness = await RouterTestingHarness.create('/data/applications/1/stages/2/plans');
  let button: HTMLButtonElement | null = null;
  await vi.waitFor(() => {
    harness.detectChanges();
    button =
      harness.routeNativeElement?.querySelector(
        'button[aria-label="View statistics for test plan 32"]',
      ) ?? null;
    if (!button) {
      throw new Error('The selected test plan statistics action has not rendered yet.');
    }
  });
  button!.click();
  await vi.waitFor(() => {
    if (TestBed.inject(Router).url !== '/metrics?applicationId=1&stageId=2&testPlanId=32') {
      throw new Error('The metrics route has not loaded yet.');
    }
  });
  await harness.fixture.whenStable();
  harness.detectChanges();

  const resultLink = harness.routeNativeElement?.querySelector<HTMLAnchorElement>('.recent-run a');
    resultLink!.click();
  await vi.waitFor(() => {
    if (TestBed.inject(Router).url !== '/test-results/1/2/42') {
      throw new Error('The selected result route has not loaded yet.');
    }
  });
  const resultRoute = TestBed.inject(Router).url;

  expect(resultRoute).toEqual('/test-results/1/2/42');
});

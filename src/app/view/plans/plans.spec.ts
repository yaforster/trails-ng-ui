import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { expect, it, vi } from 'vitest';
import { DataManagement } from '../../services/data-management';
import { routes } from '../../app.routes';

it('shows the latest application when stage requests finish out of order', async () => {
  let finishFirst!: (rows: { id: number; label: string }[]) => void;
  const firstStages = new Promise<{ id: number; label: string }[]>(resolve => { finishFirst = resolve; });
  const stages = vi.fn((id: number) => id === 1
    ? firstStages
    : Promise.resolve([{ id: 20, label: 'Second stage' }]));
  TestBed.configureTestingModule({ providers: [
    provideRouter(routes),
    { provide: DataManagement, useValue: { applications: async () => [{ id: 1 }, { id: 2 }], stages } },
  ] });
  const harness = await RouterTestingHarness.create('/data/applications/1');
  await vi.waitFor(() => expect(stages).toHaveBeenCalledWith(1));
  await harness.navigateByUrl('/data/applications/2');
  await vi.waitFor(() => expect(stages).toHaveBeenCalledWith(2));
  finishFirst([{ id: 10, label: 'First stage' }]);
  await harness.fixture.whenStable();
  harness.detectChanges();
  expect(harness.routeNativeElement?.textContent).toContain('Second stage');
  expect(harness.routeNativeElement?.textContent).not.toContain('First stage');
});

it('loads results for the selected stage and filters them by ID', async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
  const testRuns = vi.fn().mockResolvedValue([
    { id: 42, label: 'First', indicator: 'SUCCESS', timestamp: '2026-01-01T00:00:00Z' },
    { id: 73, label: 'Second', indicator: 'FAILURE', timestamp: '2026-02-01T00:00:00Z' },
  ]);
  TestBed.configureTestingModule({ providers: [
    provideRouter(routes),
    { provide: DataManagement, useValue: {
      applications: async () => [{ id: 1 }], stages: async () => [{ id: 2 }], testRuns,
    } },
  ] });
  const harness = await RouterTestingHarness.create('/test-results/applications/1/stages/2');
  await vi.waitFor(() => expect(testRuns).toHaveBeenCalledWith(1, 2));
  await harness.fixture.whenStable();
  harness.detectChanges();
  expect(harness.routeNativeElement?.textContent).toContain('Second');
  const search = harness.routeNativeElement?.querySelector<HTMLInputElement>('input[type=search]');
  search!.value = '42';
  search!.dispatchEvent(new Event('input'));
  harness.detectChanges();
  expect(harness.routeNativeElement?.textContent).toContain('First');
  expect(harness.routeNativeElement?.textContent).not.toContain('Second');
  vi.unstubAllGlobals();
});

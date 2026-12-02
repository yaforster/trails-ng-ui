import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, expect, it, vi } from 'vitest';
import { routes } from './app.routes';
import { DataManagement } from './services/data-management';

afterEach(() => vi.unstubAllGlobals());

it.each(['/', '/preview', '/live'])('opens the live catalogue from %s', async url => {
  TestBed.configureTestingModule({ providers: [
    provideRouter(routes), { provide: DataManagement, useValue: { applications: async () => [] } },
  ] });
  const harness = await RouterTestingHarness.create(url);
  expect(TestBed.inject(Router).url).toBe('/data');
  expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Data management');
  const buttons = harness.routeNativeElement?.querySelectorAll<HTMLButtonElement>('clr-button-group button');
  expect(buttons).toHaveLength(4);
  expect(Array.from(buttons ?? []).every(button => button.disabled)).toBe(true);
});

it('keeps the tree mounted across application, section and record links', async () => {
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  vi.stubGlobal('IntersectionObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  let resolveStages!: (stages: { id: number }[]) => void;
  const pendingStages = new Promise<{ id: number }[]>(resolve => { resolveStages = resolve; });
  let resolveElements!: (elements: { id: number }[]) => void;
  const pendingElements = new Promise<{ id: number }[]>(resolve => { resolveElements = resolve; });
  TestBed.configureTestingModule({ providers: [
    provideRouter(routes), { provide: DataManagement, useValue: {
      applications: async () => [{ id: 1 }], stages: () => pendingStages, elements: () => pendingElements,
    } },
  ] });
  const harness = await RouterTestingHarness.create('/data');
  await harness.fixture.whenStable();
  harness.detectChanges();
  const tree = () => harness.routeNativeElement?.querySelector('aside');
  const application = tree()?.querySelector('button.clr-treenode-link');
  expect(application?.querySelector('clr-icon[shape="application"]')).toBeTruthy();

  await harness.navigateByUrl('/data/applications/1');
  expect(tree()?.querySelector('button.clr-treenode-link')).toBe(application);
  resolveStages([{ id: 2 }]);
  await vi.waitFor(() => {
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('Stage 2');
  });
  const stage = tree()?.querySelector('clr-icon[shape="layers"]')?.closest('button');
  expect(stage?.querySelector('clr-icon[shape="layers"]')).toBeTruthy();
  const section = '/data/applications/1/stages/2/elements';
  await harness.navigateByUrl(section);
  expect(harness.routeNativeElement?.querySelectorAll('clr-button-group button:not(:disabled)')).toHaveLength(4);
  expect(tree()?.querySelector('button.clr-treenode-link[aria-current]')).toBe(stage);
  expect(stage?.getAttribute('aria-current')).toBe('page');
  resolveElements([{ id: 3 }]);
  await harness.navigateByUrl(section + '/3');
  await harness.fixture.whenStable();
  harness.detectChanges();
  expect(harness.routeNativeElement?.querySelector('clr-dg-row.selected clr-dg-cell')?.textContent).toBe('3');
});

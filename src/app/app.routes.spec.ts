import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, expect, it, vi } from 'vitest';
import { routes } from './app.routes';
import { DataManagement } from './services/data-management';

afterEach(() => vi.unstubAllGlobals());

it.each(['/', '/preview', '/live'])('opens the live catalogue from %s', async url => {
  TestBed.configureTestingModule({ providers: [
    provideRouter(routes), { provide: DataManagement, useValue: {
      applicationCatalogue: async () => ({records: [], creationHref: null}),
    } },
  ] });
  const harness = await RouterTestingHarness.create(url);
  const currentUrl = TestBed.inject(Router).url;
  const pageTitle = harness.routeNativeElement?.querySelector('h1')?.textContent;
  const buttons = harness.routeNativeElement?.querySelectorAll<HTMLButtonElement>('clr-button-group button');
  const navigationState = { buttonCount: buttons?.length, allButtonsDisabled: Array.from(buttons ?? []).every(button => button.disabled) };

  expect({ currentUrl, pageTitle, navigationState }).toEqual({
    currentUrl: '/data', pageTitle: 'Data management', navigationState: { buttonCount: 5, allButtonsDisabled: false },
  });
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
  let resolveStages!: (catalogue: { records: { id: number }[]; creationHref: string | null }) => void;
  const pendingStages = new Promise<{ records: { id: number }[]; creationHref: string | null }>(resolve => { resolveStages = resolve; });
  let resolveElements!: (elements: { id: number }[]) => void;
  const pendingElements = new Promise<{ records: { id: number }[]; creationHref: string | null }>(resolve => {
    resolveElements = records => resolve({ records, creationHref: null });
  });
  TestBed.configureTestingModule({ providers: [
    provideRouter(routes), { provide: DataManagement, useValue: {
      applicationCatalogue: async () => ({records: [{ id: 1 }], creationHref: null}),
      stageCatalogue: () => pendingStages, elementCatalogue: () => pendingElements,
    } },
  ] });
  const harness = await RouterTestingHarness.create('/data');
  await harness.fixture.whenStable();
  harness.detectChanges();
  const tree = harness.routeNativeElement?.querySelector('aside');
  const application = tree?.querySelector('button.clr-treenode-link');
  const hasApplicationIcon = Boolean(application?.querySelector('clr-icon[shape="application"]'));

  await harness.navigateByUrl('/data/applications/1');
  const applicationRemainsMounted = harness.routeNativeElement?.querySelector('aside button.clr-treenode-link') === application;
  resolveStages({records: [{ id: 2 }], creationHref: null});
  await vi.waitFor(() => {
    harness.detectChanges();
    if (!harness.routeNativeElement?.textContent?.includes('Stage 2')) {
      throw new Error('The selected application stages have not rendered yet.');
    }
  });
  const stage = harness.routeNativeElement?.querySelector('aside clr-icon[shape="layers"]')?.closest('button');
  const stageLabel = stage?.textContent?.trim();
  const hasStageIcon = Boolean(stage?.querySelector('clr-icon[shape="layers"]'));
  const section = '/data/applications/1/stages/2/elements';
  await harness.navigateByUrl(section);
  const enabledSectionCount = harness.routeNativeElement?.querySelectorAll('clr-button-group button:not(:disabled)').length;
  const selectedNode = harness.routeNativeElement?.querySelector('aside button.clr-treenode-link[aria-current]');
  const stageSelected = selectedNode === stage && stage?.getAttribute('aria-current') === 'page';
  resolveElements([{ id: 3 }]);
  await harness.navigateByUrl(section + '/3');
  await harness.fixture.whenStable();
  harness.detectChanges();
  const recordIdIsVisible = harness.routeNativeElement?.textContent?.includes('3');

  expect({ hasApplicationIcon, applicationRemainsMounted, stageLabel, hasStageIcon, enabledSectionCount,
    stageSelected, recordIdIsVisible }).toEqual({ hasApplicationIcon: true, applicationRemainsMounted: true,
    stageLabel: 'Stage 2', hasStageIcon: true, enabledSectionCount: 5, stageSelected: true,
    recordIdIsVisible: true });
});

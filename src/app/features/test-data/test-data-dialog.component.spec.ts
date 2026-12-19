import { TestBed } from '@angular/core/testing';
import { afterEach, expect, it, vi } from 'vitest';
import { CatalogueActions } from '../../services/catalogue-actions';
import { TestDataDialogComponent } from './test-data-dialog.component';
import { TestDataProfiles, type TestDataProfile } from './test-data-profiles';

afterEach(() => vi.unstubAllGlobals());

it('keeps the newer profile on screen when the older request completes last — includes result equals true', async () => {
  const profiles = { load: vi.fn(), save: vi.fn() };
  // Clarity observes container size; JSDOM does not provide browser layout observers.
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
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
  TestBed.configureTestingModule({
    imports: [TestDataDialogComponent],
    providers: [
      { provide: TestDataProfiles, useValue: profiles },
      { provide: CatalogueActions, useValue: { available: () => false } },
    ],
  });
  let finishFirst!: (profile: TestDataProfile) => void;
  const first = new Promise<TestDataProfile>((resolve) => {
    finishFirst = resolve;
  });
  profiles.load
    .mockReturnValueOnce(first)
    .mockResolvedValueOnce({ id: 2, label: 'Newer', values: [] });
  const fixture = TestBed.createComponent(TestDataDialogComponent);
  const pending = fixture.componentInstance.open({ id: 1 });
  await fixture.componentInstance.open({ id: 2 });
  finishFirst({ id: 1, label: 'Older', values: [] });
  await pending;
  fixture.detectChanges();
  const visibleProfiles = fixture.nativeElement.textContent;
  expect(visibleProfiles.includes('Newer')).toEqual(true);
});

it('keeps the newer profile on screen when the older request completes last — includes result equals false', async () => {
  const profiles = { load: vi.fn(), save: vi.fn() };
  // Clarity observes container size; JSDOM does not provide browser layout observers.
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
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
  TestBed.configureTestingModule({
    imports: [TestDataDialogComponent],
    providers: [
      { provide: TestDataProfiles, useValue: profiles },
      { provide: CatalogueActions, useValue: { available: () => false } },
    ],
  });
  let finishFirst!: (profile: TestDataProfile) => void;
  const first = new Promise<TestDataProfile>((resolve) => {
    finishFirst = resolve;
  });
  profiles.load
    .mockReturnValueOnce(first)
    .mockResolvedValueOnce({ id: 2, label: 'Newer', values: [] });
  const fixture = TestBed.createComponent(TestDataDialogComponent);
  const pending = fixture.componentInstance.open({ id: 1 });
  await fixture.componentInstance.open({ id: 2 });
  finishFirst({ id: 1, label: 'Older', values: [] });
  await pending;
  fixture.detectChanges();
  const visibleProfiles = fixture.nativeElement.textContent;
  expect(visibleProfiles.includes('Older')).toEqual(false);
});

it('renders profile values in a Clarity datagrid — rendered grid !== null equals true', async () => {
  const profiles = { load: vi.fn(), save: vi.fn() };
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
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
  TestBed.configureTestingModule({
    imports: [TestDataDialogComponent],
    providers: [
      { provide: TestDataProfiles, useValue: profiles },
      { provide: CatalogueActions, useValue: { available: () => false } },
    ],
  });
  profiles.load.mockResolvedValue({
    id: 3,
    label: 'Shared profile',
    values: [{ key: 'region', value: 'eu-west' }],
  });
  const fixture = TestBed.createComponent(TestDataDialogComponent);
  await fixture.componentInstance.open({ id: 3 });
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  const renderedGrid = fixture.nativeElement.querySelector('clr-datagrid');

  expect(renderedGrid !== null).toEqual(true);
});

it('renders profile values in a Clarity datagrid — shows the region key', async () => {
  const profiles = { load: vi.fn(), save: vi.fn() };
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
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
  TestBed.configureTestingModule({
    imports: [TestDataDialogComponent],
    providers: [
      { provide: TestDataProfiles, useValue: profiles },
      { provide: CatalogueActions, useValue: { available: () => false } },
    ],
  });
  profiles.load.mockResolvedValue({
    id: 3,
    label: 'Shared profile',
    values: [{ key: 'region', value: 'eu-west' }],
  });
  const fixture = TestBed.createComponent(TestDataDialogComponent);
  await fixture.componentInstance.open({ id: 3 });
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  fixture.nativeElement.querySelector('clr-datagrid');
  const renderedValues = fixture.nativeElement.textContent;
  expect(renderedValues.includes('region')).toEqual(true);
});

it('renders profile values in a Clarity datagrid — shows the region value', async () => {
  const profiles = { load: vi.fn(), save: vi.fn() };
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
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
  TestBed.configureTestingModule({
    imports: [TestDataDialogComponent],
    providers: [
      { provide: TestDataProfiles, useValue: profiles },
      { provide: CatalogueActions, useValue: { available: () => false } },
    ],
  });
  profiles.load.mockResolvedValue({
    id: 3,
    label: 'Shared profile',
    values: [{ key: 'region', value: 'eu-west' }],
  });
  const fixture = TestBed.createComponent(TestDataDialogComponent);
  await fixture.componentInstance.open({ id: 3 });
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  fixture.nativeElement.querySelector('clr-datagrid');
  const renderedValues = fixture.nativeElement.textContent;
  expect(renderedValues.includes('eu-west')).toEqual(true);
});

it('disables saving while a value has no key and enables it after correction — disabled before required key equals true', async () => {
  const profiles = { load: vi.fn(), save: vi.fn() };
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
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
  TestBed.configureTestingModule({
    imports: [TestDataDialogComponent],
    providers: [
      { provide: TestDataProfiles, useValue: profiles },
      { provide: CatalogueActions, useValue: { available: () => false } },
    ],
  });
  const fixture = TestBed.createComponent(TestDataDialogComponent);
  await fixture.componentInstance.open(undefined, '/api/test-data');
  fixture.detectChanges();
  await fixture.whenStable();
  const root: HTMLElement = fixture.nativeElement;
  const label = root.querySelector<HTMLInputElement>('input[name="label"]')!;
  label.value = 'Shared';
  label.dispatchEvent(new Event('input'));
  const add = [...root.querySelectorAll<HTMLButtonElement>('button')].find((button) =>
    button.textContent?.includes('Add entry'),
  )!;
  add.click();
  fixture.detectChanges();
  await fixture.whenStable();
  const value = root.querySelectorAll<HTMLInputElement>('form input')[2];
  value.value = 'example';
  value.dispatchEvent(new Event('input'));
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  const save = root.querySelector<HTMLButtonElement>('button[form="test-data-profile-form"]')!;
  const disabledBeforeRequiredKey = save.disabled;
  const key = root.querySelectorAll<HTMLInputElement>('form input')[1];
  key.value = 'name';
  key.dispatchEvent(new Event('input'));
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();

  expect(disabledBeforeRequiredKey).toEqual(true);
});

it('disables saving while a value has no key and enables it after correction — disabled after required key equals false', async () => {
  const profiles = { load: vi.fn(), save: vi.fn() };
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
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
  TestBed.configureTestingModule({
    imports: [TestDataDialogComponent],
    providers: [
      { provide: TestDataProfiles, useValue: profiles },
      { provide: CatalogueActions, useValue: { available: () => false } },
    ],
  });
  const fixture = TestBed.createComponent(TestDataDialogComponent);
  await fixture.componentInstance.open(undefined, '/api/test-data');
  fixture.detectChanges();
  await fixture.whenStable();
  const root: HTMLElement = fixture.nativeElement;
  const label = root.querySelector<HTMLInputElement>('input[name="label"]')!;
  label.value = 'Shared';
  label.dispatchEvent(new Event('input'));
  const add = [...root.querySelectorAll<HTMLButtonElement>('button')].find((button) =>
    button.textContent?.includes('Add entry'),
  )!;
  add.click();
  fixture.detectChanges();
  await fixture.whenStable();
  const value = root.querySelectorAll<HTMLInputElement>('form input')[2];
  value.value = 'example';
  value.dispatchEvent(new Event('input'));
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  const save = root.querySelector<HTMLButtonElement>('button[form="test-data-profile-form"]')!;

  const key = root.querySelectorAll<HTMLInputElement>('form input')[1];
  key.value = 'name';
  key.dispatchEvent(new Event('input'));
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  const disabledAfterRequiredKey = save.disabled;
  expect(disabledAfterRequiredKey).toEqual(false);
});

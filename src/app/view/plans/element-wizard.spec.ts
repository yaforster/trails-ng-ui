import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ClrWizardPage } from '@clr/angular/wizard';
import { expect, it, vi } from 'vitest';
import { CatalogueWorkspace } from '../../services/catalogue-workspace';
import { ElementCreation } from '../../services/element-creation';
import { ElementType } from '../../generated/hateoas/types.gen';
import { ElementWizard } from './element-wizard';

it('shows the active application and stage as selected after the choices load — selects[0] value equals 1', async () => {
  let resolveStages!: (stages: { id: number; label: string }[]) => void;
  TestBed.configureTestingModule({
    providers: [
      {
        provide: CatalogueWorkspace,
        useValue: {
          applicationOptions: async () => [{ id: 1, label: 'Application' }],
          stageOptions: () =>
            new Promise((resolve) => {
              resolveStages = resolve;
            }),
        },
      },
      { provide: ElementCreation, useValue: {} },
    ],
  });
  const fixture = TestBed.createComponent(ElementWizard);
  const opening = fixture.componentInstance.open(
    1,
    2,
    document.createElement('button'),
    '/elements',
  );
  fixture.detectChanges();
  await Promise.resolve();
  fixture.detectChanges();
  resolveStages([{ id: 2, label: 'Stage' }]);
  await opening;
  fixture.detectChanges();

  const selects = fixture.nativeElement.querySelectorAll('select') as NodeListOf<HTMLSelectElement>;
  expect(selects[0].value).toEqual('1');
});

it('shows the active application and stage as selected after the choices load — selects[1] value equals 2', async () => {
  let resolveStages!: (stages: { id: number; label: string }[]) => void;
  TestBed.configureTestingModule({
    providers: [
      {
        provide: CatalogueWorkspace,
        useValue: {
          applicationOptions: async () => [{ id: 1, label: 'Application' }],
          stageOptions: () =>
            new Promise((resolve) => {
              resolveStages = resolve;
            }),
        },
      },
      { provide: ElementCreation, useValue: {} },
    ],
  });
  const fixture = TestBed.createComponent(ElementWizard);
  const opening = fixture.componentInstance.open(
    1,
    2,
    document.createElement('button'),
    '/elements',
  );
  fixture.detectChanges();
  await Promise.resolve();
  fixture.detectChanges();
  resolveStages([{ id: 2, label: 'Stage' }]);
  await opening;
  fixture.detectChanges();

  const selects = fixture.nativeElement.querySelectorAll('select') as NodeListOf<HTMLSelectElement>;
  expect(selects[1].value).toEqual('2');
});

it('keeps earlier steps valid when the label is empty', async () => {
  TestBed.configureTestingModule({
    providers: [
      {
        provide: CatalogueWorkspace,
        useValue: {
          applicationOptions: async () => [{ id: 1 }],
          stageOptions: async () => [{ id: 2 }],
        },
      },
      { provide: ElementCreation, useValue: {} },
    ],
  });
  const fixture = TestBed.createComponent(ElementWizard);
  const wizard = fixture.componentInstance;
  await wizard.open(1, 2, document.createElement('button'), '/elements');
  wizard.type.set(ElementType.BUTTON);
  wizard.locator.set('#submit');
  wizard.step.set(2);
  fixture.detectChanges();

  const pages = fixture.debugElement
    .queryAll(By.directive(ClrWizardPage))
    .map((page) => page.injector.get(ClrWizardPage));
  expect(pages.slice(0, 3).map((page) => page.nextStepDisabled)).toEqual([false, false, true]);
});

it('retains the created element and retries only the screenshot upload — retained element id is 8', async () => {
  const create = vi
    .fn()
    .mockResolvedValue({ id: 8, _links: { uploadScreenshot: { href: '/upload' } } });
  const upload = vi
    .fn()
    .mockRejectedValueOnce(new Error('Upload failed'))
    .mockResolvedValueOnce(undefined);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: CatalogueWorkspace,
        useValue: {
          applicationOptions: async () => [{ id: 1 }],
          stageOptions: async () => [{ id: 2 }],
        },
      },
      { provide: ElementCreation, useValue: { create, upload } },
    ],
  });
  const wizard = TestBed.createComponent(ElementWizard).componentInstance;
  await wizard.open(1, 2, document.createElement('button'), '/elements');
  wizard.type.set(ElementType.BUTTON);
  wizard.locator.set('#submit');
  wizard.label.set('Submit');
  wizard.screenshot.set(new File(['image'], 'screen.png', { type: 'image/png' }));
  await wizard.submit();
  const retainedElementId = wizard.createdId();
  wizard.error();
  wizard.opened();
  wizard.error.set('');
  await wizard.submit();

  expect(retainedElementId).toBe(8);
});

it('retains the created element and retries only the screenshot upload — upload failure message equals', async () => {
  const create = vi
    .fn()
    .mockResolvedValue({ id: 8, _links: { uploadScreenshot: { href: '/upload' } } });
  const upload = vi
    .fn()
    .mockRejectedValueOnce(new Error('Upload failed'))
    .mockResolvedValueOnce(undefined);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: CatalogueWorkspace,
        useValue: {
          applicationOptions: async () => [{ id: 1 }],
          stageOptions: async () => [{ id: 2 }],
        },
      },
      { provide: ElementCreation, useValue: { create, upload } },
    ],
  });
  const wizard = TestBed.createComponent(ElementWizard).componentInstance;
  await wizard.open(1, 2, document.createElement('button'), '/elements');
  wizard.type.set(ElementType.BUTTON);
  wizard.locator.set('#submit');
  wizard.label.set('Submit');
  wizard.screenshot.set(new File(['image'], 'screen.png', { type: 'image/png' }));
  await wizard.submit();
  wizard.createdId();
  const uploadFailureMessage = wizard.error();
  wizard.opened();
  wizard.error.set('');
  await wizard.submit();

  expect(uploadFailureMessage).toEqual(expect.stringContaining('Element #8 was created'));
});

it('retains the created element and retries only the screenshot upload — wizard stayed open after upload failure is true', async () => {
  const create = vi
    .fn()
    .mockResolvedValue({ id: 8, _links: { uploadScreenshot: { href: '/upload' } } });
  const upload = vi
    .fn()
    .mockRejectedValueOnce(new Error('Upload failed'))
    .mockResolvedValueOnce(undefined);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: CatalogueWorkspace,
        useValue: {
          applicationOptions: async () => [{ id: 1 }],
          stageOptions: async () => [{ id: 2 }],
        },
      },
      { provide: ElementCreation, useValue: { create, upload } },
    ],
  });
  const wizard = TestBed.createComponent(ElementWizard).componentInstance;
  await wizard.open(1, 2, document.createElement('button'), '/elements');
  wizard.type.set(ElementType.BUTTON);
  wizard.locator.set('#submit');
  wizard.label.set('Submit');
  wizard.screenshot.set(new File(['image'], 'screen.png', { type: 'image/png' }));
  await wizard.submit();
  wizard.createdId();
  wizard.error();
  const wizardStayedOpenAfterUploadFailure = wizard.opened();
  wizard.error.set('');
  await wizard.submit();

  expect(wizardStayedOpenAfterUploadFailure).toBe(true);
});

it('retains the created element and retries only the screenshot upload — create calls includes 1 entries', async () => {
  const create = vi
    .fn()
    .mockResolvedValue({ id: 8, _links: { uploadScreenshot: { href: '/upload' } } });
  const upload = vi
    .fn()
    .mockRejectedValueOnce(new Error('Upload failed'))
    .mockResolvedValueOnce(undefined);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: CatalogueWorkspace,
        useValue: {
          applicationOptions: async () => [{ id: 1 }],
          stageOptions: async () => [{ id: 2 }],
        },
      },
      { provide: ElementCreation, useValue: { create, upload } },
    ],
  });
  const wizard = TestBed.createComponent(ElementWizard).componentInstance;
  await wizard.open(1, 2, document.createElement('button'), '/elements');
  wizard.type.set(ElementType.BUTTON);
  wizard.locator.set('#submit');
  wizard.label.set('Submit');
  wizard.screenshot.set(new File(['image'], 'screen.png', { type: 'image/png' }));
  await wizard.submit();
  wizard.createdId();
  wizard.error();
  wizard.opened();
  wizard.error.set('');
  await wizard.submit();
  const createCalls = create.mock.calls;

  expect(createCalls).toMatchObject([['/elements', expect.objectContaining({ label: 'Submit' })]]);
});

it('retains the created element and retries only the screenshot upload — upload count is 2', async () => {
  const create = vi
    .fn()
    .mockResolvedValue({ id: 8, _links: { uploadScreenshot: { href: '/upload' } } });
  const upload = vi
    .fn()
    .mockRejectedValueOnce(new Error('Upload failed'))
    .mockResolvedValueOnce(undefined);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: CatalogueWorkspace,
        useValue: {
          applicationOptions: async () => [{ id: 1 }],
          stageOptions: async () => [{ id: 2 }],
        },
      },
      { provide: ElementCreation, useValue: { create, upload } },
    ],
  });
  const wizard = TestBed.createComponent(ElementWizard).componentInstance;
  await wizard.open(1, 2, document.createElement('button'), '/elements');
  wizard.type.set(ElementType.BUTTON);
  wizard.locator.set('#submit');
  wizard.label.set('Submit');
  wizard.screenshot.set(new File(['image'], 'screen.png', { type: 'image/png' }));
  await wizard.submit();
  wizard.createdId();
  wizard.error();
  wizard.opened();
  wizard.error.set('');
  await wizard.submit();

  const uploadCount = upload.mock.calls.length;

  expect(uploadCount).toBe(2);
});

it('retains the created element and retries only the screenshot upload — wizard closed after upload retry is true', async () => {
  const create = vi
    .fn()
    .mockResolvedValue({ id: 8, _links: { uploadScreenshot: { href: '/upload' } } });
  const upload = vi
    .fn()
    .mockRejectedValueOnce(new Error('Upload failed'))
    .mockResolvedValueOnce(undefined);
  TestBed.configureTestingModule({
    providers: [
      {
        provide: CatalogueWorkspace,
        useValue: {
          applicationOptions: async () => [{ id: 1 }],
          stageOptions: async () => [{ id: 2 }],
        },
      },
      { provide: ElementCreation, useValue: { create, upload } },
    ],
  });
  const wizard = TestBed.createComponent(ElementWizard).componentInstance;
  await wizard.open(1, 2, document.createElement('button'), '/elements');
  wizard.type.set(ElementType.BUTTON);
  wizard.locator.set('#submit');
  wizard.label.set('Submit');
  wizard.screenshot.set(new File(['image'], 'screen.png', { type: 'image/png' }));
  await wizard.submit();
  wizard.createdId();
  wizard.error();
  wizard.opened();
  wizard.error.set('');
  await wizard.submit();

  const wizardClosedAfterUploadRetry = !wizard.opened();
  expect(wizardClosedAfterUploadRetry).toBe(true);
});

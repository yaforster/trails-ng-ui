import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ClrWizardPage } from '@clr/angular/wizard';
import { expect, it, vi } from 'vitest';
import { CatalogueWorkspace } from '../../services/catalogue-workspace';
import { ElementCreation } from '../../services/element-creation';
import { ElementType } from '../../generated/hateoas/types.gen';
import { ElementWizard } from './element-wizard';

it('shows the active application and stage as selected after the choices load', async () => {
  let resolveStages!: (stages: { id: number; label: string }[]) => void;
  TestBed.configureTestingModule({ providers: [
    { provide: CatalogueWorkspace, useValue: {
      applicationOptions: async () => [{ id: 1, label: 'Application' }],
      stageOptions: () => new Promise(resolve => { resolveStages = resolve; }),
    } },
    { provide: ElementCreation, useValue: {} },
  ] });
  const fixture = TestBed.createComponent(ElementWizard);
  const opening = fixture.componentInstance.open(1, 2, document.createElement('button'), '/elements');
  fixture.detectChanges();
  await Promise.resolve();
  fixture.detectChanges();
  resolveStages([{ id: 2, label: 'Stage' }]);
  await opening;
  fixture.detectChanges();

  const selects = fixture.nativeElement.querySelectorAll('select') as NodeListOf<HTMLSelectElement>;
  expect({ applicationId: selects[0].value, stageId: selects[1].value }).toEqual({ applicationId: '1', stageId: '2' });
});

it('keeps earlier steps valid when the label is empty', async () => {
  TestBed.configureTestingModule({ providers: [
    { provide: CatalogueWorkspace, useValue: {
      applicationOptions: async () => [{ id: 1 }], stageOptions: async () => [{ id: 2 }],
    } },
    { provide: ElementCreation, useValue: {} },
  ] });
  const fixture = TestBed.createComponent(ElementWizard);
  const wizard = fixture.componentInstance;
  await wizard.open(1, 2, document.createElement('button'), '/elements');
  wizard.type.set(ElementType.BUTTON);
  wizard.locator.set('#submit');
  wizard.step.set(2);
  fixture.detectChanges();

  const pages = fixture.debugElement.queryAll(By.directive(ClrWizardPage))
    .map(page => page.injector.get(ClrWizardPage));
  expect(pages.slice(0, 3).map(page => page.nextStepDisabled)).toEqual([false, false, true]);
});

it('retains the created element and retries only the screenshot upload', async () => {
  const create = vi.fn().mockResolvedValue({ id: 8, _links: { uploadScreenshot: { href: '/upload' } } });
  const upload = vi.fn().mockRejectedValueOnce(new Error('Upload failed')).mockResolvedValueOnce(undefined);
  TestBed.configureTestingModule({ providers: [
    { provide: CatalogueWorkspace, useValue: {
      applicationOptions: async () => [{ id: 1 }], stageOptions: async () => [{ id: 2 }],
    } },
    { provide: ElementCreation, useValue: { create, upload } },
  ] });
  const wizard = TestBed.createComponent(ElementWizard).componentInstance;
  await wizard.open(1, 2, document.createElement('button'), '/elements');
  wizard.type.set(ElementType.BUTTON);
  wizard.locator.set('#submit');
  wizard.label.set('Submit');
  wizard.screenshot.set(new File(['image'], 'screen.png', { type: 'image/png' }));
  await wizard.submit();
  const retainedElementId = wizard.createdId();
  const uploadFailureMessage = wizard.error();
  const wizardStayedOpenAfterUploadFailure = wizard.opened();
  wizard.error.set('');
  await wizard.submit();
  const createCalls = create.mock.calls;
  const uploadCount = upload.mock.calls.length;
  const wizardClosedAfterUploadRetry = !wizard.opened();
  expect({ retainedElementId, uploadFailureMessage, wizardStayedOpenAfterUploadFailure,
    createCalls, uploadCount, wizardClosedAfterUploadRetry }).toMatchObject({
    retainedElementId: 8, uploadFailureMessage: expect.stringContaining('Element #8 was created'),
    wizardStayedOpenAfterUploadFailure: true,
    createCalls: [['/elements', expect.objectContaining({label: 'Submit'})]],
    uploadCount: 2, wizardClosedAfterUploadRetry: true,
  });
});

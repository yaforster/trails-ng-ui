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
  const opening = fixture.componentInstance.open(1, 2, document.createElement('button'));
  fixture.detectChanges();
  await Promise.resolve();
  fixture.detectChanges();
  resolveStages([{ id: 2, label: 'Stage' }]);
  await opening;
  fixture.detectChanges();

  const selects = fixture.nativeElement.querySelectorAll('select') as NodeListOf<HTMLSelectElement>;
  expect(selects[0].value).toBe('1');
  expect(selects[1].value).toBe('2');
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
  await wizard.open(1, 2, document.createElement('button'));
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
  await wizard.open(1, 2, document.createElement('button'));
  wizard.type.set(ElementType.BUTTON);
  wizard.locator.set('#submit');
  wizard.label.set('Submit');
  wizard.screenshot.set(new File(['image'], 'screen.png', { type: 'image/png' }));
  await wizard.submit();
  expect(wizard.createdId()).toBe(8);
  expect(wizard.error()).toContain('Element #8 was created');
  expect(wizard.opened()).toBe(true);
  wizard.error.set('');
  await wizard.submit();
  expect(create).toHaveBeenCalledTimes(1);
  expect(upload).toHaveBeenCalledTimes(2);
  expect(wizard.opened()).toBe(false);
});

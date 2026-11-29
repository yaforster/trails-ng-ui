import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { Browser } from '../../generated/hateoas/types.gen';
import { TestPlanExecution } from '../../services/test-plan-execution';
import { RunDialog } from './run-dialog';

it('validates browser and recipient choices before submitting the selected plan', async () => {
  const start = vi.fn().mockResolvedValue({ executionId: 'run-1' });
  TestBed.configureTestingModule({ providers: [{ provide: TestPlanExecution, useValue: { start } }] });
  const dialog = TestBed.createComponent(RunDialog).componentInstance;
  dialog.open({ id: 42, label: 'Example' }, document.createElement('button'));
  expect(dialog.canRun()).toBe(false);
  dialog.toggleBrowser(Browser.CHROME);
  expect(dialog.canRun()).toBe(true);
  dialog.emailEnabled.set(true);
  expect(dialog.canRun()).toBe(false);
  dialog.email.set('invalid');
  dialog.addEmail();
  expect(dialog.recipients()).toEqual([]);
  dialog.email.set('person@example.com');
  dialog.addEmail();
  expect(dialog.canRun()).toBe(true);
  await dialog.run();
  expect(start).toHaveBeenCalledWith({
    testPlanID: 42,
    browsersToTest: [Browser.CHROME],
    completionNotification: { emailEnabled: true, recipientEmails: ['person@example.com'] },
  });
  expect(dialog.opened()).toBe(false);
});

it('keeps the dialog open when the request fails', async () => {
  TestBed.configureTestingModule({ providers: [
    { provide: TestPlanExecution, useValue: { start: vi.fn().mockRejectedValue(new Error('failed')) } },
  ] });
  const dialog = TestBed.createComponent(RunDialog).componentInstance;
  dialog.open({ id: 42, label: 'Example' }, document.createElement('button'));
  dialog.toggleBrowser(Browser.EDGE);
  await dialog.run();
  expect(dialog.opened()).toBe(true);
  expect(dialog.error()).toContain('could not be started');
});

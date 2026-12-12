import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { Browser } from '../../generated/hateoas/types.gen';
import { TestPlanExecution } from '../../services/test-plan-execution';
import { RunDialog } from './run-dialog';

it('validates browser and recipient choices before submitting the selected plan', async () => {
  const start = vi.fn().mockResolvedValue({ executions: [{ executionId: 'run-1', testPlanID: 42 }] });
  TestBed.configureTestingModule({ providers: [{ provide: TestPlanExecution, useValue: { start } }] });
  const dialog = TestBed.createComponent(RunDialog).componentInstance;
  dialog.open([{ id: 42, label: 'Example' }], document.createElement('button'));
  const canRunWithoutBrowser = dialog.canRun();
  dialog.toggleBrowser(Browser.CHROME);
  const canRunWithBrowser = dialog.canRun();
  dialog.emailEnabled.set(true);
  const canRunWithoutValidRecipient = dialog.canRun();
  dialog.email.set('invalid');
  dialog.addEmail();
  const recipientsAfterInvalidAddress = dialog.recipients();
  dialog.email.set('person@example.com');
  dialog.addEmail();
  const canRunWithValidRecipient = dialog.canRun();
  await dialog.run();
  const runRequest = start.mock.calls[0][0];
  const dialogIsOpenAfterRun = dialog.opened();
  expect({ canRunWithoutBrowser, canRunWithBrowser, canRunWithoutValidRecipient,
    recipientsAfterInvalidAddress, canRunWithValidRecipient, runRequest, dialogIsOpenAfterRun }).toEqual({
    canRunWithoutBrowser: false, canRunWithBrowser: true, canRunWithoutValidRecipient: false,
    recipientsAfterInvalidAddress: [], canRunWithValidRecipient: true,
    runRequest: { testPlanIDs: [42], browsersToTest: [Browser.CHROME],
      completionNotification: { emailEnabled: true, recipientEmails: ['person@example.com'] } },
    dialogIsOpenAfterRun: false,
  });
});

it('keeps the dialog open when the request fails', async () => {
  TestBed.configureTestingModule({ providers: [
    { provide: TestPlanExecution, useValue: { start: vi.fn().mockRejectedValue(new Error('failed')) } },
  ] });
  const dialog = TestBed.createComponent(RunDialog).componentInstance;
  dialog.open([{ id: 42, label: 'Example' }], document.createElement('button'));
  dialog.toggleBrowser(Browser.EDGE);
  await dialog.run();
  expect({ opened: dialog.opened(), error: dialog.error() })
    .toMatchObject({ opened: true, error: expect.stringContaining('could not be started') });
});

it('submits the selected plans together with the shared browser and email settings', async () => {
  const start = vi.fn().mockResolvedValue({executions: [
    {testPlanID: 8, executionId: 'run-eight'}, {testPlanID: 12, executionId: 'run-twelve'},
  ]});
  TestBed.configureTestingModule({providers: [{provide: TestPlanExecution, useValue: {start}}]});
  const dialog = TestBed.createComponent(RunDialog).componentInstance;
  dialog.open([{id: 8, label: 'Login'}, {id: 12, label: 'Checkout'}], document.createElement('button'));
  dialog.toggleBrowser(Browser.FIREFOX);
  dialog.emailEnabled.set(true);
  dialog.email.set('team@example.com');
  dialog.addEmail();

  await dialog.run();

  expect(start).toHaveBeenCalledWith({testPlanIDs: [8, 12], browsersToTest: [Browser.FIREFOX],
    completionNotification: {emailEnabled: true, recipientEmails: ['team@example.com']}});
  expect(dialog.opened()).toBe(false);
});

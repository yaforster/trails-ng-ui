import { Component, computed, inject, signal } from '@angular/core';
import { ClrAlertModule, ClrModalModule } from '@clr/angular';
import { Browser, type Browser as BrowserValue } from '../../generated/hateoas/types.gen';
import { TestPlanExecution } from '../../services/test-plan-execution';
import { ApiFailure } from '../../services/api-transport';
import { normalizeRecipientEmail, recipientEmailError } from './completion-email';

@Component({
  selector: 'app-run-dialog',
  imports: [ClrAlertModule, ClrModalModule],
  templateUrl: './run-dialog.html',
  styleUrl: './run-dialog.css',
})
export class RunDialog {
  private readonly execution = inject(TestPlanExecution);
  private opener?: HTMLElement;
  readonly browsers = Object.values(Browser);
  readonly plans = signal<Array<{ id: number; label: string }>>([]);
  readonly opened = signal(false);
  readonly selected = signal<BrowserValue[]>([]);
  readonly emailEnabled = signal(false);
  readonly email = signal('');
  readonly recipients = signal<string[]>([]);
  readonly emailError = signal('');
  readonly error = signal('');
  readonly pending = signal(false);
  readonly canRun = computed(() => !this.pending() && this.selected().length > 0 &&
    (!this.emailEnabled() || !recipientEmailError(this.recipients())));

  open(plans: Array<{ id: number; label: string }>, opener: HTMLElement): void {
    this.plans.set(plans);
    this.opener = opener;
    this.selected.set([]);
    this.emailEnabled.set(false);
    this.email.set('');
    this.recipients.set([]);
    this.emailError.set('');
    this.error.set('');
    this.opened.set(true);
  }

  change(open: boolean): void {
    if (this.pending()) return;
    this.opened.set(open);
    if (!open) requestAnimationFrame(() => this.opener?.focus());
  }

  toggleBrowser(browser: BrowserValue): void {
    this.selected.update(selected => selected.includes(browser)
      ? selected.filter(item => item !== browser) : [...selected, browser]);
  }

  addEmail(): void {
    const value = this.email().trim();
    const error = recipientEmailError([...this.recipients(), value]);
    if (error) {
      this.emailError.set(error);
      return;
    }
    this.recipients.update(items => [...items, normalizeRecipientEmail(value)]);
    this.email.set('');
    this.emailError.set('');
  }

  removeEmail(email: string): void {
    this.recipients.update(items => items.filter(item => item !== email));
  }

  async run(): Promise<void> {
    const plans = this.plans();
    if (!plans.length || !this.canRun()) return;
    this.pending.set(true);
    this.error.set('');
    try {
      await this.execution.start({
        testPlanIDs: plans.map(plan => plan.id),
        browsersToTest: this.selected(),
        ...(this.emailEnabled() ? {
          completionNotification: { emailEnabled: true, recipientEmails: this.recipients() },
        } : {}),
      });
      this.pending.set(false);
      this.change(false);
    } catch (error) {
      this.error.set(this.startError(error));
      this.pending.set(false);
    }
  }

  private startError(error: unknown): string {
    if (error instanceof ApiFailure && error.status === 503) {
      return 'Execution capacity is currently full. Try again when a slot is available.';
    }
    if (error instanceof ApiFailure && error.violations.some(violation =>
      violation.code === 'TEST_EXECUTION_CAPACITY_EXCEEDED')) {
      return 'This selection exceeds the configured execution capacity. Remove some plans and try again.';
    }
    return 'The test run could not be started. Please try again.';
  }
}

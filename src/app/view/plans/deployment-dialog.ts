import { Component, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrAlertModule, ClrFormsModule, ClrModalModule } from '@clr/angular';
import { DeploymentReport } from '../../services/deployment-report';

@Component({
  selector: 'app-deployment-dialog',
  imports: [FormsModule, ClrAlertModule, ClrFormsModule, ClrModalModule],
  template: `
    @if (opened()) {
      <clr-modal [clrModalOpen]="true" [clrModalClosable]="!busy()" (clrModalOpenChange)="!$event && close()">
        <h3 class="modal-title">Add deployment</h3>
        <div class="modal-body">
          @if (error()) { <clr-alert clrAlertType="danger" [clrAlertClosable]="false"><clr-alert-item><span class="alert-text">{{error()}}</span></clr-alert-item></clr-alert> }
          <form clrForm #form="ngForm" id="deployment-form" (ngSubmit)="save()">
            <clr-input-container><label>Version</label><input clrInput name="version" required [(ngModel)]="version" [disabled]="busy()" /><clr-control-error>Enter a version.</clr-control-error></clr-input-container>
            <clr-input-container><label>Deployed at</label><input clrInput name="deployedAt" type="datetime-local" required [(ngModel)]="deployedAt" [disabled]="busy()" /><clr-control-error>Enter a valid date and time.</clr-control-error></clr-input-container>
          </form>
        </div>
        <div class="modal-footer"><button class="btn btn-outline" type="button" [disabled]="busy()" (click)="close()">Cancel</button>
          <button class="btn btn-success" type="submit" form="deployment-form" [disabled]="busy() || !href || form.invalid">{{busy() ? 'Saving…' : 'Add deployment'}}</button></div>
      </clr-modal>
    }
  `,
})
export class DeploymentDialog {
  private readonly service = inject(DeploymentReport);
  readonly completed = output<void>();
  readonly opened = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  version = '';
  deployedAt = '';
  href = '';

  open(href: string): void {
    if (this.busy()) return;
    if (!href) return;
    this.version = '';
    const now = new Date();
    this.deployedAt = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    this.href = href;
    this.error.set('');
    this.opened.set(true);
  }

  close(): void { if (!this.busy()) this.opened.set(false); }

  async save(): Promise<void> {
    if (this.busy() || !this.href) return;
    this.busy.set(true);
    this.error.set('');
    try { await this.service.report(this.href, this.version, this.deployedAt); this.busy.set(false); this.close(); this.completed.emit(); }
    catch { this.error.set('The deployment could not be reported. Check your input and permissions, then try again.'); }
    finally { this.busy.set(false); }
  }
}

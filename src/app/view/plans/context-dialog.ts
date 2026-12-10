import { Component, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrAlertModule, ClrFormsModule, ClrModalModule } from '@clr/angular';
import { ContextCreation } from '../../services/context-creation';

@Component({selector: 'app-context-dialog', imports: [FormsModule, ClrAlertModule, ClrFormsModule, ClrModalModule], template: `
  @if (opened()) {
    <clr-modal [clrModalOpen]="true" [clrModalClosable]="!busy()" (clrModalOpenChange)="!$event && close()">
      <h3 class="modal-title">Add {{applicationId === null ? 'application' : 'stage'}}</h3>
      <div class="modal-body">
        @if (error()) { <clr-alert clrAlertType="danger" [clrAlertClosable]="false"><clr-alert-item><span class="alert-text">{{error()}}</span></clr-alert-item></clr-alert> }
        <form clrForm #form="ngForm" id="context-create-form" (ngSubmit)="save()">
          <clr-input-container><label>Label</label><input clrInput name="label" required [(ngModel)]="label" [disabled]="busy()" /><clr-control-error>Enter a label.</clr-control-error></clr-input-container>
          @if (applicationId !== null) { <clr-input-container><label>URL</label><input clrInput name="url" type="url" required [(ngModel)]="url" [disabled]="busy()" /><clr-control-error>Enter a URL.</clr-control-error></clr-input-container> }
        </form>
      </div>
      <div class="modal-footer"><button type="button" class="btn btn-outline" [disabled]="busy()" (click)="close()">Cancel</button><button type="submit" form="context-create-form" class="btn btn-success" [disabled]="busy() || !href || form.invalid || !label.trim() || (applicationId !== null && !url.trim())">{{busy() ? 'Saving…' : 'Add'}}</button></div>
    </clr-modal>
  }
`})
export class ContextDialog {
  private readonly service = inject(ContextCreation);
  readonly completed = output<void>();
  readonly opened = signal(false); readonly busy = signal(false); readonly error = signal('');
  applicationId: number | null = null; label = ''; url = ''; href = '';
  open(applicationId: number | null, href: string): void {
    if (this.busy()) return;
    if (!href) return;
    this.applicationId = applicationId; this.label = ''; this.url = ''; this.href = href;
    this.error.set(''); this.opened.set(true);
  }
  close(): void { if (!this.busy()) this.opened.set(false); }
  async save(): Promise<void> {
    if (this.busy() || !this.href) return;
    this.busy.set(true); this.error.set('');
    try { await this.service.create(this.href, this.label, this.applicationId === null ? undefined : this.url); this.busy.set(false); this.close(); this.completed.emit(); }
    catch { this.error.set('The item could not be created. Check your input and permissions, then try again.'); }
    finally { this.busy.set(false); }
  }
}

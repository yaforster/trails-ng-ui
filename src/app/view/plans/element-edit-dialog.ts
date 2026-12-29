import { Component, DestroyRef, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrAlertModule, ClrFormsModule, ClrModalModule } from '@clr/angular';
import { ElementType, LocatorType, type Element } from '../../generated/hateoas/types.gen';
import { ElementDetailsService } from '../../services/element-details';
import { LocatorMetadata } from '../../services/locator-metadata';

@Component({
  selector: 'app-element-edit-dialog',
  imports: [FormsModule, ClrAlertModule, ClrFormsModule, ClrModalModule],
  template: `
    @if (opened()) {
      <clr-modal [clrModalOpen]="true" [clrModalClosable]="!busy()" (clrModalOpenChange)="!$event && close()">
        <h3 class="modal-title">Edit element</h3>
        <div class="modal-body">
          @if (loading()) { <p role="status">Loading element…</p> }
          @if (error()) { <clr-alert clrAlertType="danger" [clrAlertClosable]="false"><clr-alert-item><span class="alert-text">{{error()}}</span></clr-alert-item></clr-alert> }
          @if (element()) {
            <form clrForm #form="ngForm" id="edit-element-form" (ngSubmit)="save()">
              <clr-input-container><label>Label</label><input clrInput name="label" required [(ngModel)]="label" [disabled]="busy()" /><clr-control-error>Enter a label.</clr-control-error></clr-input-container>
              <clr-select-container><label>Element type</label><select clrSelect name="type" required [(ngModel)]="type" [disabled]="busy()">@for (item of types; track item) { <option [value]="item">{{item}}</option> }</select></clr-select-container>
              <clr-select-container><label>Locator type</label><select clrSelect name="locatorType" required [(ngModel)]="locatorType" [disabled]="busy()">@for (item of locatorTypes; track item) { <option [value]="item">{{item === 'VISIBLE_TEXT' ? 'Visible Text' : item}}</option> }</select></clr-select-container>
              @if (locatorType === 'VISIBLE_TEXT') {
                <clr-alert clrAlertType="warning" [clrAlertClosable]="false"><clr-alert-item>
                  <span class="alert-text">Visible Text is less reliable. Trails searches for the best matching visible
                    label. Page changes or duplicate labels can cause failures. CSS and XPath are usually more reliable.</span>
                </clr-alert-item></clr-alert>
              }
              <clr-input-container><label>Locator</label><input clrInput name="locator" required [(ngModel)]="locator" [disabled]="busy()" /><clr-control-error>Enter a locator.</clr-control-error></clr-input-container>
            </form>
            <div class="modal-footer"><button class="btn btn-outline" type="button" [disabled]="busy()" (click)="close()">Cancel</button><button class="btn btn-primary" type="submit" form="edit-element-form" [disabled]="busy() || form.invalid || !label.trim() || !locator.trim()">{{busy() ? 'Saving…' : 'Save'}}</button></div>
          } @else if (!loading()) { <div class="modal-footer"><button class="btn btn-outline" type="button" (click)="close()">Close</button></div> }
        </div>
      </clr-modal>
    }
  `,
})
export class ElementEditDialog {
  private readonly service = inject(ElementDetailsService);
  private request?: AbortController;
  readonly completed = output<void>();
  readonly opened = signal(false);
  readonly loading = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly element = signal<Element | null>(null);
  readonly types = Object.values(ElementType);
  private readonly locatorMetadata = inject(LocatorMetadata);
  get locatorTypes(): LocatorType[] { return this.locatorMetadata.types(); }
  label = '';
  locator = '';
  type: ElementType = ElementType.TEXT;
  locatorType: LocatorType = LocatorType.CSS;

  constructor() { inject(DestroyRef).onDestroy(() => this.request?.abort()); }

  async open(application: number, stage: number, id: number): Promise<void> {
    if (this.busy()) return;
    this.request?.abort();
    const request = new AbortController(); this.request = request;
    this.opened.set(true); this.loading.set(true); this.error.set(''); this.element.set(null);
    try {
      const {element} = await this.service.load(application, stage, id, request.signal);
      if (request.signal.aborted) return;
      if (element.retired === true || !element._links?.['update']?.href || !element.type || !element.locatorType) throw new Error();
      this.label = element.label ?? ''; this.locator = element.locatorString ?? '';
      this.type = element.type; this.locatorType = element.locatorType; this.element.set(element);
    } catch { if (!request.signal.aborted) this.error.set('The element could not be opened for editing.'); }
    finally { if (!request.signal.aborted) this.loading.set(false); }
  }

  close(): void { if (!this.busy()) { this.request?.abort(); this.opened.set(false); this.element.set(null); } }

  async save(): Promise<void> {
    const element = this.element();
    if (!element || this.busy() || !this.label.trim() || !this.locator.trim()) return;
    this.busy.set(true); this.error.set('');
    try {
      await this.service.update(element, {label: this.label.trim(), type: this.type, locatorType: this.locatorType, locatorString: this.locator.trim()});
      this.busy.set(false); this.close(); this.completed.emit();
    } catch { this.error.set('The element could not be saved. Check your input and permissions, then try again.'); }
    finally { this.busy.set(false); }
  }
}

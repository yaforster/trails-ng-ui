import { Component, inject, input, OnDestroy, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ClrPopoverHostDirective, ClrPopoverModuleNext, ClrPopoverService } from '@clr/angular/popover/common';
import { ClrIcon } from '@clr/angular/icon';
import { ClrDatagridModule } from '@clr/angular/data/datagrid';
import { ClrAlertModule, ClrModalModule } from '@clr/angular';
import type { Element } from '../../generated/hateoas/types.gen';
import { ElementDetailsService } from '../../services/element-details';

@Component({
  selector: 'app-element-details',
  imports: [ClrPopoverModuleNext, ClrIcon, ClrDatagridModule, ClrAlertModule, ClrModalModule],
  hostDirectives: [ClrPopoverHostDirective],
  template: `
    <button type="button" class="btn btn-sm btn-primary btn-icon" clrPopoverOrigin
      [attr.aria-label]="'View element ' + elementId()" title="View element"
      [attr.aria-expanded]="open()" (click)="show($event)">
      <clr-icon shape="eye" aria-hidden="true" />
    </button>
    <ng-template [clrPopoverContent]="open()" clrPopoverContentAt="bottom-left">
      <section class="card element-popover" role="dialog" aria-label="Element details">
        <div class="card-header">Element details</div>
        <div class="card-block">
        @if (loading()) { <p role="status">Loading element details…</p> }
        @if (error()) { <clr-alert clrAlertType="danger" [clrAlertLightweight]="true"><clr-alert-item><span class="alert-text">{{error()}}</span></clr-alert-item></clr-alert> }
        @if (element(); as item) {
          <clr-datagrid>
            <clr-dg-column>Field</clr-dg-column>
            <clr-dg-column>Value</clr-dg-column>
            <clr-dg-row><clr-dg-cell>ID</clr-dg-cell><clr-dg-cell>{{item.id ?? '—'}}</clr-dg-cell></clr-dg-row>
            <clr-dg-row><clr-dg-cell>Label</clr-dg-cell><clr-dg-cell>{{item.label ?? '—'}}</clr-dg-cell></clr-dg-row>
            <clr-dg-row><clr-dg-cell>Type</clr-dg-cell><clr-dg-cell>{{item.type ?? '—'}}</clr-dg-cell></clr-dg-row>
            <clr-dg-row><clr-dg-cell>Locator type</clr-dg-cell><clr-dg-cell>{{item.locatorType ?? '—'}}</clr-dg-cell></clr-dg-row>
            <clr-dg-row><clr-dg-cell>Locator</clr-dg-cell><clr-dg-cell>{{item.locatorString ?? '—'}}</clr-dg-cell></clr-dg-row>
            <clr-dg-row><clr-dg-cell>Status</clr-dg-cell><clr-dg-cell>{{item.retired === true ? 'Retired' : item.retired === false ? 'Active' : '—'}}</clr-dg-cell></clr-dg-row>
          </clr-datagrid>
          @if (screenshot()) {
            <div class="screenshot clr-row clr-no-gutters clr-justify-content-center">
              <img [src]="screenshot()" alt="Element screenshot" />
            </div>
            <button type="button" class="btn btn-sm" (click)="showOriginal()">View original size</button>
          } @else if (screenshotError()) {
            <clr-alert clrAlertType="warning" [clrAlertLightweight]="true"><clr-alert-item><span class="alert-text">The screenshot could not be loaded.</span></clr-alert-item></clr-alert>
          } @else if (!loading()) {
            <clr-alert clrAlertType="info" [clrAlertLightweight]="true"><clr-alert-item><span class="alert-text">No screenshot available for this element.</span></clr-alert-item></clr-alert>
          }
        }
        <div class="popover-actions clr-row clr-no-gutters clr-justify-content-end">
          <button type="button" class="btn" (click)="close()">Close</button>
        </div>
        </div>
      </section>
    </ng-template>
    @if (originalScreenshot()) {
    <clr-modal [clrModalOpen]="true" (clrModalOpenChange)="onOriginalOpenChange($event)" clrModalSize="xl">
      <h3 class="modal-title">Element screenshot</h3>
      <div class="modal-body original-screenshot">
        @if (originalScreenshot()) { <img [src]="originalScreenshot()" alt="Element screenshot in original size" /> }
      </div>
      <div class="modal-footer"><button type="button" class="btn btn-outline" (click)="closeOriginal()">Close</button></div>
    </clr-modal>
    }
  `,
  styles: [`:host { display: flex; flex: 0 0 28px; }
    :host > .btn { width: 28px; height: 28px; min-width: 0; padding: 0; margin: 0; }
    .element-popover { width: min(30rem, 90vw); max-height: 70vh; overflow: auto; margin: 0; }
    .screenshot, .popover-actions { margin-top: var(--layout-gap); }
    .screenshot img { display: block; max-width: 100%; height: auto; }
    .original-screenshot { overflow: auto; max-height: 70vh; }
    .original-screenshot img { display: block; max-width: none; width: auto; height: auto; }`],
})
export class ElementDetails implements OnDestroy {
  readonly applicationId = input.required<number>();
  readonly stageId = input.required<number>();
  readonly elementId = input.required<number>();
  private readonly service = inject(ElementDetailsService);
  private readonly popover = inject(ClrPopoverService);
  private sequence = 0;
  private request?: AbortController;
  private screenshotBlob?: Blob;
  readonly open = signal(false);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly screenshotError = signal(false);
  readonly element = signal<Element | null>(null);
  readonly screenshot = signal('');
  readonly originalScreenshot = signal('');

  constructor() {
    this.popover.openChange.pipe(takeUntilDestroyed()).subscribe(isOpen => {
      if (!isOpen && this.open()) this.close();
    });
  }

  async show(event?: Event): Promise<void> {
    if (this.open()) {
      this.close();
      return;
    }
    const sequence = ++this.sequence;
    const request = new AbortController();
    this.request?.abort();
    this.request = request;
    if (event) this.popover.openEvent = event;
    this.clear();
    this.open.set(true);
    this.loading.set(true);
    try {
      const details = await this.service.load(
        this.applicationId(), this.stageId(), this.elementId(), request.signal,
      );
      if (sequence !== this.sequence) return;
      this.element.set(details.element);
      this.screenshotError.set(details.screenshotFailed);
      if (details.screenshot) {
        this.screenshotBlob = details.screenshot;
        this.screenshot.set(URL.createObjectURL(details.screenshot));
      }
    } catch {
      if (sequence === this.sequence) this.error.set('The element could not be loaded.');
    } finally {
      if (sequence === this.sequence) this.loading.set(false);
    }
  }

  close(): void {
    this.sequence++;
    this.request?.abort();
    this.request = undefined;
    this.open.set(false);
    this.clear();
  }
  showOriginal(): void {
    if (!this.screenshotBlob) return;
    this.closeOriginal();
    this.originalScreenshot.set(URL.createObjectURL(this.screenshotBlob));
  }
  onOriginalOpenChange(open: boolean): void { if (!open) this.closeOriginal(); }
  closeOriginal(): void {
    if (this.originalScreenshot()) URL.revokeObjectURL(this.originalScreenshot());
    this.originalScreenshot.set('');
  }
  ngOnDestroy(): void { this.close(); this.closeOriginal(); }
  private clear(): void {
    if (this.screenshot()) URL.revokeObjectURL(this.screenshot());
    this.screenshot.set('');
    this.screenshotBlob = undefined;
    this.screenshotError.set(false);
    this.element.set(null);
    this.error.set('');
  }
}

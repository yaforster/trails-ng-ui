import { HttpClient } from '@angular/common/http';
import { Component, inject, input, OnDestroy, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ClrPopoverHostDirective, ClrPopoverModuleNext, ClrPopoverService } from '@clr/angular/popover/common';
import { ClrIcon } from '@clr/angular/icon';
import { ClrDatagridModule } from '@clr/angular/data/datagrid';
import { firstValueFrom } from 'rxjs';
import { getElement } from '../../generated/hateoas/sdk.gen';
import { client } from '../../generated/hateoas/client.gen';
import type { Element } from '../../generated/hateoas/types.gen';

@Component({
  selector: 'app-element-details',
  imports: [ClrPopoverModuleNext, ClrIcon, ClrDatagridModule],
  hostDirectives: [ClrPopoverHostDirective],
  template: `
    <button type="button" class="btn btn-sm btn-primary btn-icon" clrPopoverOrigin
      [attr.aria-label]="'View element ' + elementId()" title="View element"
      [attr.aria-expanded]="open()" (click)="show($event)">
      <clr-icon shape="eye" aria-hidden="true" />
    </button>
    <ng-template [clrPopoverContent]="open()" clrPopoverContentAt="bottom-left">
      <section class="element-popover" role="dialog" aria-label="Element details">
        <h2>Element details</h2>
        @if (loading()) { <p role="status">Loading element details…</p> }
        @if (error()) { <p class="alert alert-danger" role="alert">{{error()}}</p> }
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
          } @else if (screenshotError()) {
            <p class="alert alert-warning" role="alert">The screenshot could not be loaded.</p>
          } @else if (!loading()) {
            <p class="alert alert-info">No screenshot available for this element.</p>
          }
        }
        <div class="popover-actions clr-row clr-no-gutters clr-justify-content-end">
          <button type="button" class="btn" (click)="close()">Close</button>
        </div>
      </section>
    </ng-template>
  `,
  styles: [`:host { display: flex; flex: 0 0 28px; }
    :host > .btn { width: 28px; height: 28px; min-width: 0; padding: 0; margin: 0; }
    .element-popover { background: var(--surface); color: inherit; border: 1px solid var(--line); padding: var(--space-md); width: min(30rem, 90vw); max-height: 70vh; overflow: auto; box-shadow: 0 4px 16px #0004; }
    .screenshot, .popover-actions { margin-top: var(--layout-gap); }
    img { display: block; max-width: 100%; height: auto; }`],
})
export class ElementDetails implements OnDestroy {
  readonly applicationId = input.required<number>();
  readonly stageId = input.required<number>();
  readonly elementId = input.required<number>();
  private readonly http = inject(HttpClient);
  private readonly popover = inject(ClrPopoverService);
  private sequence = 0;
  readonly open = signal(false);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly screenshotError = signal(false);
  readonly element = signal<Element | null>(null);
  readonly screenshot = signal('');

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
    if (event) this.popover.openEvent = event;
    this.clear();
    this.open.set(true);
    this.loading.set(true);
    try {
      const path = { applicationId: this.applicationId(), stageId: this.stageId(), elementId: this.elementId() };
      const result = await getElement({ path, query: { includeRetired: true } });
      if (result.error || !result.data) throw new Error('Element unavailable');
      if (sequence !== this.sequence) return;
      this.element.set(result.data);
      const href = result.data._links?.['screenshot']?.href;
      if (href) {
        try {
          const base = client.getConfig().baseUrl;
          if (!base) throw new Error('Missing service URL');
          const url = new URL(href, base);
          if (url.origin !== new URL(base).origin || url.username || url.password) throw new Error('Untrusted screenshot URL');
          const blob = await firstValueFrom(this.http.get(url.href, { responseType: 'blob', redirect: 'error', credentials: 'omit' }));
          if (sequence === this.sequence) this.screenshot.set(URL.createObjectURL(blob));
        } catch {
          if (sequence === this.sequence) this.screenshotError.set(true);
        }
      }
    } catch {
      if (sequence === this.sequence) this.error.set('The element could not be loaded.');
    } finally {
      if (sequence === this.sequence) this.loading.set(false);
    }
  }

  close(): void { this.sequence++; this.open.set(false); this.clear(); }
  ngOnDestroy(): void { this.close(); }
  private clear(): void {
    if (this.screenshot()) URL.revokeObjectURL(this.screenshot());
    this.screenshot.set('');
    this.screenshotError.set(false);
    this.element.set(null);
    this.error.set('');
  }
}

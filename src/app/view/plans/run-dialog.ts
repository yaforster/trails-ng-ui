import { Component, signal } from '@angular/core';
import { ClrModalModule } from '@clr/angular';
import type { Plan } from '../../shared/domain/workspace';

@Component({selector:'app-run-dialog',imports:[ClrModalModule],template:`
<clr-modal [clrModalOpen]="opened()" (clrModalOpenChange)="change($event)" [clrModalSkipAnimation]="true">
<h2 class="modal-title">Run test plan</h2><div class="modal-body">
<small>EXECUTION / CONFIGURATION</small><h3>{{plan()?.name}}</h3><p>Select the browsers for this execution.</p>
<fieldset class="controls clr-row clr-no-gutters"><legend class="clr-col-12">Browsers</legend><label class="clr-col-auto"><input type="checkbox"> Edge</label>
<label class="clr-col-auto"><input type="checkbox"> Firefox</label><label class="clr-col-auto"><input type="checkbox"> Chrome</label></fieldset>
<fieldset><legend>Completion notification</legend><label><input type="checkbox"> Email test results after completion</label></fieldset>
<p>Preview only. No test runs or emails will be sent.</p></div>
<div class="modal-footer"><button type="button" class="btn btn-outline" (click)="change(false)">Cancel</button>
<button type="button" class="btn btn-primary" disabled>Start test run</button></div></clr-modal>`})
export class RunDialog {
  readonly plan = signal<Plan|null>(null);
  readonly opened = signal(false);
  private opener?: HTMLElement;
  open(plan:Plan, opener:HTMLElement) {
    this.plan.set(plan); this.opener=opener;
    this.opened.set(true);
  }
  change(open:boolean) {
    this.opened.set(open);
    if (!open) requestAnimationFrame(()=>this.opener?.focus());
  }
}

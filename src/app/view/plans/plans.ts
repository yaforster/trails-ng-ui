import { Component, inject, signal } from '@angular/core';
import { ClrDropdownModule } from '@clr/angular';
import { RouterLink } from '@angular/router';
import { PreviewFacade } from '../../services/preview-facade';
import { RunDialog } from './run-dialog';

@Component({imports:[RunDialog,ClrDropdownModule,RouterLink],template:`
<small>CATALOGUE</small><h1>Data management</h1><p>Maintain elements, reusable test data, deployments and test plans for the selected context.</p>
<div class="sections"><strong>Test plans</strong><button disabled>Elements</button><button disabled>Test data</button><button disabled>Deployments</button></div>
<section class="panel"><div class="panel-heading"><div><h2>Available test plans</h2><p>Test plans for Test App / Test stage.</p></div><div>
<button class="btn btn-sm" [attr.aria-pressed]="!retired()" (click)="retired.set(false)">Active</button>
<button class="btn btn-sm" [attr.aria-pressed]="retired()" (click)="retired.set(true)">Retired</button></div></div>
<table class="table"><thead><tr><th>ID</th><th>Label</th><th>State</th><th>Actions</th></tr></thead><tbody>
@for (plan of plans; track plan.id) {@if(plan.retired === retired()){
<tr><td>{{plan.id}}</td><td>{{plan.name}}</td><td>{{plan.retired?'Retired':'Active'}}</td>
<td><clr-dropdown><button type="button" class="btn btn-sm" #opener [attr.aria-label]="'Actions for '+plan.name" clrDropdownTrigger>Actions ▾</button>
<clr-dropdown-menu *clrIfOpen clrPosition="bottom-right">
@if (!plan.retired){<button type="button" clrDropdownItem (click)="dialog.open(plan,opener)">Run test plan</button>
<a clrDropdownItem [routerLink]="['/preview/model',plan.id]">Open modeller</a>}
<button type="button" clrDropdownItem [clrDisabled]="true">{{plan.retired?'Restore':'Retire'}} (unavailable)</button></clr-dropdown-menu></clr-dropdown></td></tr>
}}</tbody></table></section><app-run-dialog #dialog/>`})
export class Plans {
  readonly plans = inject(PreviewFacade).previewPlans();
  readonly retired = signal(false);
}

import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ClrVerticalNavModule } from '@clr/angular';

@Component({imports:[RouterLink,RouterLinkActive,RouterOutlet,ClrVerticalNavModule],template:`
<div class="workspace clr-row clr-no-gutters"><clr-vertical-nav class="clr-col-12 clr-col-md-auto" aria-label="Workspace"><div class="nav-header">OFFLINE PREVIEW</div>
<a clrVerticalNavLink routerLink="/preview/plans" routerLinkActive="active" ariaCurrentWhenActive="page">Data management</a>
<a clrVerticalNavLink [routerLink]="['/preview/model',route.firstChild?.snapshot?.paramMap?.get('planId') ?? '13']" routerLinkActive="active" ariaCurrentWhenActive="page">Test plan modeller</a>
<a clrVerticalNavLink routerLink="/preview/results" routerLinkActive="active" ariaCurrentWhenActive="page">Test results</a><div class="nav-divider"></div>
<a clrVerticalNavLink routerLink="/login">Leave preview</a></clr-vertical-nav>
<main class="clr-col-12 clr-col-md"><details open class="panel context"><summary><strong>Execution context</strong>　 Test App / Test stage</summary>
<div class="controls"><label>Application<span class="clr-select-wrapper"><select disabled><option>Test App</option></select></span></label>
<label>Stage<span class="clr-select-wrapper"><select disabled><option>Test stage</option></select></span></label></div></details>
<router-outlet/></main></div>`})
export class Workspace { readonly route=inject(ActivatedRoute); }

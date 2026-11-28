import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PreviewFacade } from '../../services/preview-facade';
import { Outcome } from '../../shared/component/outcome';

@Component({imports:[RouterLink,Outcome],template:`
<section class="panel"><div class="panel-heading clr-row clr-no-gutters"><div class="clr-col-12 clr-col-sm"><a routerLink="/preview/results">← Back to results</a><h1>Test result details</h1></div>
<div class="clr-col-12 clr-col-sm-auto"><button disabled class="btn">Print</button><button disabled class="btn">Download files</button></div></div>
@if(detail();as item){<p>Run #{{item.run.id}} · {{item.run.plan}} · {{item.run.timestamp}} UTC　<app-outcome [passed]="item.run.passed"/></p>
<details class="panel" open><summary>Browser execution · {{item.browser}} · Set #{{item.setId}}</summary>
<details class="panel" open><summary>Test path result · #{{item.path.id}}</summary>
<div class="metrics clr-row clr-no-gutters"><span class="clr-col-12 clr-col-sm">Path result <b>#{{item.path.id}}</b></span><span class="clr-col-12 clr-col-sm">Actions in path <b>{{item.path.actions.length}}</b></span>
<span class="clr-col-12 clr-col-sm">Downloaded artifacts <b>{{item.path.artifacts}}</b></span></div>
@for(action of item.path.actions;track action.id){<details class="panel" [open]="$first"><summary>Action #{{action.id}} · {{action.name}}　<app-outcome [passed]="action.passed"/></summary>
<p>{{action.message}}</p>
@if(action.screenshot;as image){<figure><img [src]="image.src" [alt]="image.description"><figcaption>Action screenshot · Local preview fixture</figcaption></figure>}
</details>}</details></details>
} @else {<p>Preview result not found.</p>}</section>`})
export class ResultDetail {
  private readonly params=toSignal(inject(ActivatedRoute).paramMap);
  private readonly facade=inject(PreviewFacade);
  readonly detail=computed(()=>this.facade.previewDetail(this.params()?.get('id')??null));
}

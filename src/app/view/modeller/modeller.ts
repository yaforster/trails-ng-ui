import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PreviewFacade } from '../../services/preview-facade';

@Component({imports:[RouterLink],template:`
<small>DESIGN / READ-ONLY GRAPH</small><h1>Test plan modeller</h1>
@if (graph(); as model) {<section class="designer panel clr-row clr-no-gutters"><aside class="clr-col-12 clr-col-md-3"><h2>Available elements</h2>
@for (item of model.palette; track item){<div class="element">◇　{{item}}</div>}</aside>
<div class="canvas clr-col-12 clr-col-md-9"><strong>{{model.plan.name}}</strong>
<div class="graph-viewport" tabindex="0" aria-label="Scrollable graph viewport">
<svg [style.width.%]="zoom()" viewBox="0 0 900 350" role="img" [attr.aria-label]="description()">
@for (node of model.nodes;track node.id;let i=$index){<g [attr.transform]="position(i)">
@if(!$last){<path d="M178 46 H197 V84 H222" fill="none" stroke-width="3"/>}
<rect width="178" height="92" rx="5"/>
<text x="12" y="23" class="kind">{{i+1}} / {{node.kind}}</text><text x="12" y="52">{{node.name}}</text>
<text x="12" y="77" class="kind">{{node.target}}</text></g>}</svg></div>
<div class="graph-footer"><div role="group" aria-label="Graph toolbar" class="graph-tools">
<strong>Viewport</strong>
<button type="button" class="btn btn-sm" [disabled]="zoom()===100" (click)="zoom.set(zoom()-25)">Zoom out</button>
<output>{{zoom()}}%</output><button type="button" class="btn btn-sm" [disabled]="zoom()===200" (click)="zoom.set(zoom()+25)">Zoom in</button>
<button type="button" class="btn btn-sm" (click)="zoom.set(100)">Fit graph</button>
<button type="button" class="btn btn-sm" disabled>Save graph</button></div>
<svg viewBox="0 0 900 350" class="minimap" role="img" aria-label="Graph minimap">
@for(node of model.nodes;track node.id;let i=$index){<rect [attr.transform]="position(i)" width="178" height="92"/>}</svg></div></div></section>
} @else {<p>Preview plan not found.</p>}<a routerLink="/preview/plans">← Back to plans</a>`})
export class Modeller {
  private readonly facade=inject(PreviewFacade);
  private readonly params=toSignal(inject(ActivatedRoute).paramMap);
  readonly graph=computed(()=>this.facade.previewGraph(this.params()?.get('planId')??null));
  readonly description=computed(()=>this.graph()?.nodes.map(node=>node.name).join(' → '));
  readonly zoom=signal(100);
  position(index:number){return `translate(${12+222*index} ${55+38*index})`;}
}

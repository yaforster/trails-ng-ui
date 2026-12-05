import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PreviewFacade } from '../../services/preview-facade';
import { Outcome } from '../../shared/component/outcome';

@Component({imports:[RouterLink,Outcome],template:`
<section class="panel result-list"><div class="panel-heading clr-row clr-no-gutters"><div class="clr-col-12 clr-col-sm"><small>EXECUTION HISTORY</small><h1>Test results</h1></div>
<label class="clr-col-12 clr-col-sm-auto">Search ID<input type="search" #search (input)="filter(search.value)" class="clr-input"></label></div>
<p>Test plan run results for the selected application and stage. Times in UTC.</p>
<table class="table"><thead><tr><th>ID</th><th>Label</th><th>Result</th><th [attr.aria-sort]="descending()?'descending':'ascending'"><button (click)="sort()">Timestamp {{descending()?'↓':'↑'}}</button></th><th>Application / Stage</th><th>Actions</th></tr></thead>
<tbody>@for(row of visible();track row.id){<tr><td>{{row.id}}</td><td>{{row.plan}}</td><td><app-outcome [passed]="row.passed"/></td><td>{{row.timestamp}}</td><td>Test App / Test stage</td>
<td><a [routerLink]="['/preview/results',row.id]" [attr.aria-label]="'Inspect result '+row.id">Inspect →</a></td></tr>}
@empty {<tr><td colspan="6">No results match that ID.</td></tr>}</tbody></table>
<footer><button class="btn btn-sm" [disabled]="!page()" (click)="page.set(page()-1)">Previous</button>
<span aria-live="polite">Page {{page()+1}} of {{pages()}}</span><button class="btn btn-sm" [disabled]="page()+1>=pages()" (click)="page.set(page()+1)">Next</button></footer></section>`})
export class Results {
  private readonly rows=inject(PreviewFacade).previewResults();
  private readonly query=signal('');
  readonly descending=signal(true);
  readonly page=signal(0);
  readonly filtered=computed(()=>this.rows.filter(r=>String(r.id).includes(this.query())).sort((a,b)=>
    (this.descending()?-1:1)*a.timestamp.localeCompare(b.timestamp)));
  readonly pages=computed(()=>Math.max(1,Math.ceil(this.filtered().length/10)));
  readonly visible=computed(()=>this.filtered().slice(this.page()*10,(this.page()+1)*10));
  filter(value:string){this.query.set(value.trim());this.page.set(0);}
  sort(){this.descending.update(v=>!v);this.page.set(0);}
}

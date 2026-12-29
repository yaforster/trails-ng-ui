import { DatePipe } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ClrDatagridModule } from '@clr/angular/data/datagrid';
import { ClarityIcons, ClrIcon, eyeIcon } from '@clr/angular/icon';
import { LucideTag } from '@lucide/angular';
import type { CatalogueRow } from '../../services/catalogue-workspace';
import type { TagResource } from '../../generated/hateoas/types.gen';
import { TagFilterComponent } from '../../features/tags/tag-filter.component';

@Component({
  selector: 'app-results-grid',
  imports: [DatePipe, RouterLink, ClrDatagridModule, ClrIcon, LucideTag, TagFilterComponent],
  template: `
    <div class="filters results-filters">
      <label>Search ID
        <input type="search" [value]="search()" (input)="searchChange.emit($any($event.target).value)"
          placeholder="Search ID" class="clr-input" />
      </label>
      <button type="button" class="btn" [disabled]="loading() || !stageId()" (click)="reload.emit()">Reload</button>
      <app-tag-filter [tags]="availableTags()" [selected]="selectedTagIds()"
        (selectionChange)="tagSelectionChange.emit($event)" />
      <label>Match <span class="clr-select-wrapper"><select [value]="tagMatch()" (change)="tagMatchChange.emit($any($event.target).value)">
        <option value="ANY">Any selected tag</option><option value="ALL">All selected tags</option>
      </select></span></label>
    </div>
    @if (stageId()) {
      <clr-datagrid class="results-grid" [clrDgLoading]="loading()">
        <clr-dg-column [clrDgField]="'id'">ID</clr-dg-column>
        <clr-dg-column [clrDgField]="'label'">Label</clr-dg-column>
        <clr-dg-column [clrDgField]="'indicator'">Result</clr-dg-column>
        <clr-dg-column [clrDgField]="'timestamp'">Timestamp</clr-dg-column>
        <clr-dg-column [clrDgField]="'applicationId'">Application</clr-dg-column>
        <clr-dg-column [clrDgField]="'stageId'">Stage</clr-dg-column>
        <clr-dg-column>Tags</clr-dg-column>
        <clr-dg-column>Actions</clr-dg-column>
        <clr-dg-placeholder>No test results found.</clr-dg-placeholder>
        <clr-dg-row *clrDgItems="let result of rows()">
          <clr-dg-cell>{{result.id}}</clr-dg-cell>
          <clr-dg-cell>{{result.label ?? '—'}}</clr-dg-cell>
          <clr-dg-cell><span class="label" [class.label-success]="result.indicator === 'SUCCESS'"
            [class.label-danger]="result.indicator === 'FAILURE'"
            [class.label-warning]="result.indicator === 'PARTIAL_SUCCESS'">{{result.indicator ?? '—'}}</span></clr-dg-cell>
          <clr-dg-cell>{{result.timestamp ? (result.timestamp | date:'medium') : '—'}}</clr-dg-cell>
          <clr-dg-cell>{{result.applicationId ?? '—'}}</clr-dg-cell>
          <clr-dg-cell>{{result.stageId ?? '—'}}</clr-dg-cell>
          <clr-dg-cell class="tag-cell">
            <div class="result-tags">
              @for (tag of result.tags ?? []; track tag.id) {
                <span class="label result-tag"><svg lucideTag [size]="13" aria-hidden="true"></svg><span>{{tag.label}}</span></span>
              } @empty { — }
            </div>
          </clr-dg-cell>
          <clr-dg-cell class="actions-cell">
            <a class="btn btn-sm btn-primary btn-icon result-view-button"
              [routerLink]="['/test-results', applicationId(), stageId(), result.id]"
              [attr.aria-label]="'View test result ' + result.id" title="View test result">
              <clr-icon shape="eye" aria-hidden="true" />
            </a>
          </clr-dg-cell>
        </clr-dg-row>
        <clr-dg-footer>
          <clr-dg-pagination #pagination [clrDgPageSize]="10">
            {{pagination.firstItem + 1}}–{{pagination.lastItem + 1}} of {{pagination.totalItems}} results
          </clr-dg-pagination>
        </clr-dg-footer>
      </clr-datagrid>
    } @else { <p>Select an application and stage to browse test results.</p> }
  `,
  styles: [`
    :host { display: flex; flex: 1 1 auto; flex-direction: column; min-width: 0; min-height: 0; }
    .results-grid { flex: 1 1 auto; min-height: 0; }
    .filters { display: flex; flex-wrap: wrap; gap: var(--layout-gap); margin-bottom: var(--space-sm); }
    .results-filters { align-items: flex-end; }
    .tag-cell, .result-tags { min-width: 0; max-width: 100%; }
    .result-tags { display: flex; flex-wrap: wrap; gap: var(--space-xs); }
    .result-tag { display: inline-flex; align-items: center; gap: var(--space-xs); max-width: 100%; white-space: normal; }
    .result-tag span { min-width: 0; overflow-wrap: anywhere; }
    .actions-cell { text-align: right; }
    .result-view-button.btn.btn-sm {
      display: inline-flex; align-items: center; justify-content: center;
      width: 28px; min-width: 28px; height: 28px; min-height: 28px;
      padding: 0; margin: 0;
    }
  `],
})
export class ResultsGrid {
  readonly rows = input.required<CatalogueRow[]>();
  readonly loading = input.required<boolean>();
  readonly applicationId = input.required<number | null>();
  readonly stageId = input.required<number | null>();
  readonly search = input.required<string>();
  readonly searchChange = output<string>();
  readonly reload = output<void>();
  readonly availableTags = input<TagResource[]>([]);
  readonly selectedTagIds = input<number[]>([]);
  readonly tagMatch = input<'ANY' | 'ALL'>('ANY');
  readonly tagSelectionChange = output<number[]>();
  readonly tagMatchChange = output<'ANY' | 'ALL'>();

  constructor() {
    ClarityIcons.addIcons(eyeIcon);
  }
}

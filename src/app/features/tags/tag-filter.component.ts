import { Component, computed, input, output } from '@angular/core';
import { ClrCheckboxModule } from '@clr/angular/forms/checkbox';
import { ClrDropdownModule } from '@clr/angular/popover/dropdown';
import type { TagResource } from '../../generated/hateoas/types.gen';

@Component({
  selector: 'app-tag-filter',
  imports: [ClrCheckboxModule, ClrDropdownModule],
  template: `
    <div class="filter-field">
      <span>Tags</span>
      <clr-dropdown>
        <button type="button" class="btn btn-sm tag-filter-trigger" clrDropdownTrigger
          [disabled]="tags().length === 0">{{label()}}</button>
        <clr-dropdown-menu *clrIfOpen clrPosition="bottom-left">
          <div class="tag-filter-menu" role="group" aria-label="Filter by tags">
            @for (tag of tags(); track tag.id) {
              <clr-checkbox-wrapper>
                <input type="checkbox" clrCheckbox [checked]="selected().includes(tag.id)"
                  (change)="toggle(tag.id, $any($event.target).checked)" />
                <label>{{tag.label}}</label>
              </clr-checkbox-wrapper>
            }
            <button type="button" class="btn btn-sm btn-link" clrDropdownItem
              [disabled]="selected().length === 0" (click)="selectionChange.emit([])">Clear selection</button>
          </div>
        </clr-dropdown-menu>
      </clr-dropdown>
    </div>
  `,
  styles: [`
    :host, .filter-field { display: flex; flex-direction: column; min-width: 0; }
    .filter-field { gap: var(--space-xs); }
    .tag-filter-trigger { display: flex; align-items: center; justify-content: space-between; min-width: 10rem; margin: 0; }
    .tag-filter-menu { display: flex; flex-direction: column; gap: var(--space-xs); max-width: min(24rem, 80vw); max-height: min(60vh, 24rem); overflow: auto; padding: var(--space-sm); }
    .tag-filter-menu clr-checkbox-wrapper { min-width: 0; }
    .tag-filter-menu label { overflow-wrap: anywhere; }
  `],
})
export class TagFilterComponent {
  readonly tags = input<TagResource[]>([]);
  readonly selected = input<number[]>([]);
  readonly selectionChange = output<number[]>();
  readonly label = computed(() => this.selected().length === 0 ? 'All tags' : `${this.selected().length} selected`);

  toggle(id: number, checked: boolean): void {
    const selected = this.selected();
    const updated = checked ? [...new Set([...selected, id])] : selected.filter(item => item !== id);
    this.selectionChange.emit(updated.sort((left, right) => left - right));
  }
}

import { TestBed } from '@angular/core/testing';
import { TagFilterComponent } from './tag-filter.component';

describe('TagFilterComponent', () => {
  it('emits sorted selections and removes deselected tags', () => {
    const fixture = TestBed.createComponent(TagFilterComponent);
    const filter = fixture.componentInstance;
    const changes: number[][] = [];
    filter.selectionChange.subscribe(value => changes.push(value));
    fixture.componentRef.setInput('selected', [8]);

    filter.toggle(3, true);
    fixture.componentRef.setInput('selected', [3, 8]);
    filter.toggle(8, false);

    expect(changes).toEqual([[3, 8], [3]]);
  });
});

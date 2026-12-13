import { Component, inject, output, signal } from '@angular/core';
import { ClrAlertModule, ClrCheckboxModule, ClrModalModule } from '@clr/angular';
import { LucideTag } from '@lucide/angular';
import type { TagReference, TagResource } from '../../generated/hateoas/types.gen';
import { TagManagement } from './tag-management.service';

@Component({
  selector: 'app-tag-assignment-dialog',
  imports: [ClrAlertModule, ClrCheckboxModule, ClrModalModule, LucideTag],
  template: `
    @if (opened()) {
      <clr-modal [clrModalOpen]="true" [clrModalClosable]="!saving()" (clrModalOpenChange)="!$event && close()">
        <h3 class="modal-title"><svg lucideTag [size]="18" aria-hidden="true"></svg> Tags for {{planLabel()}}</h3>
        <div class="modal-body">
          @if (error()) { <clr-alert clrAlertType="danger" [clrAlertClosable]="false"><clr-alert-item><span class="alert-text">{{error()}}</span></clr-alert-item></clr-alert> }
          @if (loading()) { <p>Loading active tags…</p> }
          @if (!loading() && choices().length === 0) { <p>No active tags are available. Create one in Data management → Tags.</p> }
          @for (tag of choices(); track tag.id) {
            <clr-checkbox-wrapper>
              <input type="checkbox" clrCheckbox [checked]="selected().has(tag.id)"
                [disabled]="saving()" (change)="toggle(tag.id, $any($event.target).checked)" />
              <label>{{tag.label}} @if (tag.description) { — {{tag.description}} }</label>
            </clr-checkbox-wrapper>
          }
        </div>
        <div class="modal-footer"><button type="button" class="btn btn-outline" [disabled]="saving()" (click)="close()">Cancel</button>
          <button type="button" class="btn btn-primary" [disabled]="loading() || saving()" (click)="save()">{{saving() ? 'Saving…' : 'Save tags'}}</button>
        </div>
      </clr-modal>
    }
  `,
})
export class TagAssignmentDialog {
  private readonly tags = inject(TagManagement);
  readonly completed = output<void>();
  readonly opened = signal(false);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly choices = signal<TagResource[]>([]);
  readonly selected = signal<Set<number>>(new Set());
  readonly planLabel = signal('test plan');
  private context: { applicationId: number; stageId: number; testPlanId: number } | null = null;

  async open(applicationId: number, stageId: number, testPlanId: number, label: string, selected: TagReference[]): Promise<void> {
    this.context = { applicationId, stageId, testPlanId };
    this.planLabel.set(label); this.selected.set(new Set(selected.map(tag => tag.id)));
    this.error.set(''); this.opened.set(true); this.loading.set(true);
    try { this.choices.set(await this.tags.list({ includeRetired: false, search: '' })); }
    catch { this.error.set('Active tags could not be loaded. Please retry.'); }
    finally { this.loading.set(false); }
  }

  toggle(id: number, checked: boolean): void {
    this.selected.update(current => {
      const next = new Set(current);
      if (checked) next.add(id); else next.delete(id);
      return next;
    });
  }

  close(): void { if (!this.saving()) this.opened.set(false); }

  async save(): Promise<void> {
    if (!this.context || this.loading() || this.saving()) return;
    this.saving.set(true); this.error.set('');
    try {
      await this.tags.assign(this.context.applicationId, this.context.stageId, this.context.testPlanId,
        [...this.selected()]);
      this.opened.set(false); this.completed.emit();
    } catch (error) {
      this.error.set(error instanceof Error && 'status' in error && error.status === 409
        ? 'One of the selected tags was retired. No assignments changed; reload active tags and try again.'
        : 'Tags could not be saved. No assignments changed; please retry.');
    } finally { this.saving.set(false); }
  }
}

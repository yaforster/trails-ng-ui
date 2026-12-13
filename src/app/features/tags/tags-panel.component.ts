import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrAlertModule, ClrDatagridModule, ClrFormsModule, ClrIcon, ClrModalModule } from '@clr/angular';
import { ClarityIcons, pencilIcon, plusIcon, archiveIcon, unarchiveIcon } from '@clr/angular/icon';
import { LucideTag } from '@lucide/angular';
import type { TagAffectedTestPlan, TagDefinition, TagResource } from '../../generated/hateoas/types.gen';
import { TagManagement } from './tag-management.service';

ClarityIcons.addIcons(pencilIcon, plusIcon, archiveIcon, unarchiveIcon);

@Component({
  selector: 'app-tags-panel',
  imports: [FormsModule, ClrAlertModule, ClrDatagridModule, ClrFormsModule, ClrIcon, ClrModalModule, LucideTag],
  templateUrl: './tags-panel.component.html',
  styleUrl: './tags-panel.component.css',
})
export class TagsPanel {
  private readonly tags = inject(TagManagement);
  readonly rows = signal<TagResource[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly search = signal('');
  readonly status = signal('active');
  readonly editorOpen = signal(false);
  readonly saving = signal(false);
  readonly editing = signal<TagResource | null>(null);
  readonly label = signal('');
  readonly description = signal('');
  readonly retireTarget = signal<TagResource | null>(null);
  readonly affectedPlans = signal<TagAffectedTestPlan[]>([]);
  readonly retirementError = signal('');
  readonly retirementPreviewReady = signal(false);
  readonly retirementLoading = signal(false);
  readonly retiring = signal(false);

  get labelValue(): string { return this.label(); }
  set labelValue(value: string) { this.label.set(value); }
  get descriptionValue(): string { return this.description(); }
  set descriptionValue(value: string) { this.description.set(value); }

  constructor() { void this.reload(); }

  async reload(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      this.rows.set(await this.tags.list({
        includeRetired: this.status() !== 'active', search: this.search(),
      }));
    } catch {
      this.rows.set([]);
      this.error.set('Tags could not be loaded. Please retry.');
    } finally { this.loading.set(false); }
  }

  openCreate(): void {
    this.editing.set(null); this.label.set(''); this.description.set(''); this.error.set(''); this.editorOpen.set(true);
  }

  openEdit(tag: TagResource): void {
    this.editing.set(tag); this.label.set(tag.label); this.description.set(tag.description ?? '');
    this.error.set(''); this.editorOpen.set(true);
  }

  async save(): Promise<void> {
    const definition: TagDefinition = { label: this.label().trim(), description: this.description().trim() || undefined };
    if (!definition.label || this.saving()) return;
    this.saving.set(true); this.error.set('');
    try {
      await this.tags.save(this.editing()?.id ?? null, definition);
      this.editorOpen.set(false);
      await this.reload();
    } catch (error) {
      this.error.set(error instanceof Error && 'status' in error && error.status === 409
        ? 'A tag with this label already exists, including retired tags.'
        : 'The tag could not be saved. Check the label and try again.');
    } finally { this.saving.set(false); }
  }

  async requestRetirement(tag: TagResource): Promise<void> {
    this.retireTarget.set(tag); this.affectedPlans.set([]); this.retirementLoading.set(true);
    this.retirementError.set(''); this.retirementPreviewReady.set(false);
    try {
      this.affectedPlans.set((await this.tags.affectedPlans(tag.id)) ?? []);
      this.retirementPreviewReady.set(true);
    }
    catch { this.retirementError.set('The affected test plans could not be loaded. The tag was not retired.'); }
    finally { this.retirementLoading.set(false); }
  }

  closeRetirement(): void { if (!this.retiring() && !this.retirementLoading()) this.retireTarget.set(null); }

  async confirmRetirement(): Promise<void> {
    const target = this.retireTarget();
    if (!target || this.retiring() || this.retirementLoading() || !this.retirementPreviewReady()) return;
    this.retiring.set(true); this.retirementError.set('');
    try {
      await this.tags.retire(target.id);
      this.retireTarget.set(null);
      await this.reload();
    } catch { this.retirementError.set('The tag could not be retired. Please retry.'); }
    finally { this.retiring.set(false); }
  }

  async restore(tag: TagResource): Promise<void> {
    this.error.set('');
    try { await this.tags.restore(tag.id); await this.reload(); }
    catch { this.error.set('The tag could not be restored. Please retry.'); }
  }
}

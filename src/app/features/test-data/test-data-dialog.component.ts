import { Component, DestroyRef, inject, output, signal, viewChild } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { ClrAlertModule, ClrFormsModule, ClrModalModule } from '@clr/angular';
import { ClrDatagridModule } from '@clr/angular/data/datagrid';
import type { TestDataEntry } from '../../generated/hateoas/types.gen';
import { ApiFailure } from '../../services/api-transport';
import { CatalogueActions } from '../../services/catalogue-actions';
import type { CatalogueRow } from '../../services/catalogue-workspace';
import { TestDataProfiles, type TestDataProfile } from './test-data-profiles';

type DialogMode = 'detail' | 'create' | 'edit' | 'retire' | 'restore';

@Component({
  selector: 'app-test-data-dialog',
  imports: [FormsModule, ClrAlertModule, ClrFormsModule, ClrModalModule, ClrDatagridModule],
  templateUrl: './test-data-dialog.component.html',
})
export class TestDataDialogComponent {
  private readonly profiles = inject(TestDataProfiles);
  private readonly form = viewChild(NgForm);
  protected readonly lifecycle = inject(CatalogueActions);
  private request?: AbortController;
  private createHref = '';
  readonly completed = output<void>();
  protected readonly opened = signal(false);
  protected readonly mode = signal<DialogMode>('detail');
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly profile = signal<TestDataProfile | null>(null);
  protected label = '';
  protected entries: TestDataEntry[] = [];

  constructor() {
    inject(DestroyRef).onDestroy(() => this.request?.abort());
  }

  async open(record?: CatalogueRow, creationHref?: string): Promise<void> {
    if (this.saving()) return;
    this.request?.abort();
    const request = new AbortController();
    this.request = request;
    this.opened.set(true);
    this.mode.set(record ? 'detail' : 'create');
    this.loading.set(true);
    this.profile.set(null);
    this.error.set('');
    this.label = '';
    this.entries = [];
    this.createHref = '';
    try {
      if (record) {
        const profile = await this.profiles.load(record.id, request.signal);
        if (!request.signal.aborted) this.profile.set(profile);
      } else if (creationHref) {
        this.createHref = creationHref;
      } else {
        throw new Error('The server does not offer a create operation for test data.');
      }
    } catch (error) {
      if (!request.signal.aborted) this.reportError(error);
    } finally {
      if (!request.signal.aborted) this.loading.set(false);
    }
  }

  protected edit(profile: TestDataProfile): void {
    if (profile.retired || !profile._links?.['update']?.href) return;
    this.label = profile.label ?? '';
    this.entries = profile.values.map(entry => ({ ...entry }));
    this.error.set('');
    this.mode.set('edit');
  }

  protected async submit(): Promise<void> {
    if (this.loading() || this.saving()) return;
    const mode = this.mode();
    if ((mode === 'create' || mode === 'edit') && !this.canSubmit()) return;
    const profile = this.profile();
    this.error.set('');
    this.saving.set(true);
    try {
      if (mode === 'create' || mode === 'edit') {
        const href = mode === 'create' ? this.createHref : profile?._links?.['update']?.href;
        if (!href) throw new Error('The service did not offer this action.');
        await this.profiles.save(href, this.label, this.entries);
      } else if (profile && (mode === 'retire' || mode === 'restore')) {
        await this.lifecycle.execute(profile, mode);
      } else {
        return;
      }
      if (this.request?.signal.aborted) return;
      this.opened.set(false);
      this.completed.emit();
    } catch (error) {
      if (!this.request?.signal.aborted) this.reportError(error);
    } finally {
      this.saving.set(false);
    }
  }

  protected close(): void {
    if (this.saving()) return;
    this.request?.abort();
    this.opened.set(false);
  }

  protected canSubmit(): boolean {
    return !this.loading() && !this.saving() && !!this.label.trim() &&
      !this.form()?.invalid &&
      (this.mode() !== 'create' || !!this.createHref);
  }

  private reportError(error: unknown): void {
    if (error instanceof ApiFailure && error.violations.length) {
      this.error.set(error.violations.map(item => item.message).join(' '));
      return;
    }
    this.error.set(error instanceof Error ? error.message : 'The request could not be completed.');
  }
}

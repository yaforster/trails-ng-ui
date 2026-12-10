import { Component, computed, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrAlertModule, ClrFormsModule, ClrModalModule } from '@clr/angular';
import { CatalogueActions, type CatalogueAction } from '../../services/catalogue-actions';
import { CatalogueWorkspace, type CatalogueRow } from '../../services/catalogue-workspace';

@Component({
  selector: 'app-catalogue-action-dialog',
  imports: [FormsModule, ClrAlertModule, ClrFormsModule, ClrModalModule],
  template: `
    @if (target()) {
    <clr-modal [clrModalOpen]="!!target()" [clrModalClosable]="!busy()"
      (clrModalOpenChange)="!$event && close()">
      <h3 class="modal-title">{{title()}}</h3>
      <div class="modal-body">
        <p>{{target()?.label ?? target()?.name ?? ('Record ' + target()?.id)}}</p>
        @if (action() === 'transport') {
          <p>Copy this record to another active stage in the same application.</p>
          <clr-select-container>
            <label for="transport-stage">Target stage</label>
            <select clrSelect id="transport-stage" required [disabled]="busy() || loading()"
              [ngModel]="stage()" (ngModelChange)="stage.set(+$event || null)">
              <option [ngValue]="null">Select a stage</option>
              @for (item of stages(); track item.id) {
                <option [value]="item.id">{{item.label ?? item.name}}</option>
              }
            </select>
          </clr-select-container>
          @if (loading()) { <p role="status">Loading stages…</p> }
          @else if (!stages().length) { <p>No other active stages are available.</p> }
        } @else {
          <p>{{action() === 'retire' ? 'Retire this record? It can be restored later.' : 'Restore this record to the active catalogue?'}}</p>
        }
        @if (error()) {
          <clr-alert clrAlertType="danger" [clrAlertClosable]="false">
            <clr-alert-item><span class="alert-text">{{error()}}</span></clr-alert-item>
          </clr-alert>
        }
      </div>
      <div class="modal-footer">
        <button class="btn btn-outline" type="button" [disabled]="busy()" (click)="close()">Cancel</button>
        <button class="btn" [class.btn-danger]="action() === 'retire'"
          [class.btn-success]="action() === 'restore'" [class.btn-primary]="action() === 'transport'"
          type="button" [disabled]="busy() || loading() || (action() === 'transport' && !stage())"
          (click)="confirm()">{{busy() ? 'Saving…' : title()}}</button>
      </div>
    </clr-modal>
    }
  `,
})
export class CatalogueActionDialog {
  private readonly actions = inject(CatalogueActions);
  private readonly catalogue = inject(CatalogueWorkspace);
  private generation = 0;
  readonly completed = output<void>();
  readonly target = signal<CatalogueRow | null>(null);
  readonly action = signal<CatalogueAction>('retire');
  readonly busy = signal(false);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly stage = signal<number | null>(null);
  readonly stages = signal<CatalogueRow[]>([]);
  readonly title = computed(() => ({retire: 'Retire', restore: 'Restore', transport: 'Transport'}[this.action()]));

  async open(row: CatalogueRow, action: CatalogueAction, applicationId: number, sourceStageId: number): Promise<void> {
    if (this.busy()) return;
    const generation = ++this.generation;
    this.target.set(row);
    this.action.set(action);
    this.error.set('');
    this.stage.set(null);
    this.stages.set([]);
    this.loading.set(action === 'transport');
    if (action !== 'transport') return;
    try {
      const [stages, resource] = await Promise.all([
        this.catalogue.stageOptions(applicationId), this.actions.prepare(row, action),
      ]);
      if (generation === this.generation) {
        this.target.set(resource);
        this.stages.set(stages.filter(item => item.id !== sourceStageId && item.retired !== true));
      }
    } catch {
      if (generation === this.generation) this.error.set('Transport could not be prepared. Check your permissions and available stages, then reopen this dialog.');
    } finally {
      if (generation === this.generation) this.loading.set(false);
    }
  }

  close(): void {
    if (this.busy()) return;
    this.generation++;
    this.target.set(null);
  }

  async confirm(): Promise<void> {
    const row = this.target();
    if (!row || this.busy() || this.loading()) return;
    if (this.action() === 'transport' && !this.stages().some(item => item.id === this.stage())) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.actions.execute(row, this.action(), this.stage() ?? undefined);
      this.busy.set(false);
      this.close();
      this.completed.emit();
    } catch {
      this.error.set('The change could not be completed. Your selection has been kept. Check your permissions and try again.');
    } finally {
      this.busy.set(false);
    }
  }
}

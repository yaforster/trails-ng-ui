import { computed, Injectable, signal } from '@angular/core';

export interface WorkspaceSelection {
  readonly applicationId: number | null;
  readonly stageId: number | null;
}

@Injectable({ providedIn: 'root' })
export class WorkspaceContext {
  private readonly current = signal<WorkspaceSelection>({ applicationId: null, stageId: null });
  readonly selection = this.current.asReadonly();
  readonly applicationId = computed(() => this.current().applicationId);
  readonly stageId = computed(() => this.current().stageId);

  select(applicationId: number | null, stageId: number | null): void {
    const selection = this.current();
    if (selection.applicationId === applicationId && selection.stageId === stageId) return;
    this.current.set({ applicationId, stageId });
  }
}

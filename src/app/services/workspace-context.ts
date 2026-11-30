import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class WorkspaceContext {
  readonly applicationId = signal<number | null>(null);
  readonly stageId = signal<number | null>(null);

  select(applicationId: number | null, stageId: number | null): void {
    this.applicationId.set(applicationId);
    this.stageId.set(stageId);
  }
}

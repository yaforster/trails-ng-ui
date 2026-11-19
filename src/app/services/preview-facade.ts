import { Injectable, inject } from '@angular/core';
import { PreviewAdapter } from './preview-adapter';
import { LiveAdapter } from './live-adapter';

@Injectable({providedIn: 'root'})
export class PreviewFacade {
  private readonly local = inject(PreviewAdapter);
  private readonly live = inject(LiveAdapter);
  previewPlans() { return this.local.plans; }
  previewResults() { return this.local.results; }
  previewGraph(planId: string|null) { return this.local.graph(planId); }
  previewDetail(runId: string|null) { return this.local.detail(runId); }
  discoverLive() { return this.live.discover(); }
}

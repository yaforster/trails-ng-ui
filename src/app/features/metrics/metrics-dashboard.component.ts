import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { WorkspaceContext } from '../../services/workspace-context';
import { ClrAlertModule } from '@clr/angular';
import { ClrProgressBarModule } from '@clr/angular/progress/progress-bars';
import { ClrTimelineLayout, ClrTimelineModule, ClrTimelineStepState } from '@clr/angular/timeline';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MetricsDashboardService } from './metrics-dashboard.service';
import { metricsSelectionFromParams } from './metrics-selection';
import type { MetricsActivityDay, MetricsTimelineItem } from './metrics.models';

@Component({
  selector: 'app-metrics-dashboard',
  imports: [DatePipe, DecimalPipe, RouterLink, ClrAlertModule, ClrProgressBarModule, ClrTimelineModule],
  templateUrl: './metrics-dashboard.component.html',
  styleUrl: './metrics-dashboard.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MetricsDashboardComponent {
  protected readonly vertical = ClrTimelineLayout.VERTICAL;
  private readonly route = inject(ActivatedRoute);
  private readonly context = inject(WorkspaceContext);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly dashboard = inject(MetricsDashboardService);
  protected readonly state = this.dashboard.state;
  protected readonly selectionError = signal(false);
  private currentSelection: ReturnType<typeof metricsSelectionFromParams> = null;

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      const selection = metricsSelectionFromParams(params);
      this.currentSelection = selection;
      this.selectionError.set(selection === null);
      if (selection) {
        this.context.select(selection.applicationId, selection.stageId);
        void this.dashboard.load(selection);
      }
      else this.dashboard.clear();
    });
  }

  protected reload(): void {
    const selection = this.currentSelection;
    if (selection) void this.dashboard.load(selection);
  }

  protected runLink(item: MetricsTimelineItem): string[] | null {
    const data = this.state().data;
    return data && item.kind === 'run' && item.runId !== undefined
      ? ['/test-results', String(data.selection.applicationId), String(data.selection.stageId), String(item.runId)] : null;
  }

  protected recentRunLink(runId: number | undefined): string[] | null {
    const data = this.state().data;
    return data && runId !== undefined
      ? ['/test-results', String(data.selection.applicationId), String(data.selection.stageId), String(runId)] : null;
  }

  protected activityTitle(count: number): string { return count === 1 ? '1 run' : `${count} runs`; }
  protected activityClass(day: MetricsActivityDay): string {
    if (!day.count || day.indicator === 'UNKNOWN') return 'activity-none';
    const intensity = day.count < 3 ? 'low' : day.count < 7 ? 'medium' : 'high';
    return `activity-${day.indicator.toLowerCase().replace('_success', '')} activity-${intensity}`;
  }

  protected timelineState(item: MetricsTimelineItem): ClrTimelineStepState {
    if (item.kind === 'deployment' || item.indicator === 'PARTIAL_SUCCESS' || item.indicator === 'UNKNOWN') return ClrTimelineStepState.CURRENT;
    if (item.indicator === 'SUCCESS') return ClrTimelineStepState.SUCCESS;
    return item.indicator === 'FAILURE' ? ClrTimelineStepState.ERROR : ClrTimelineStepState.CURRENT;
  }

  protected progressColor(indicator: string): string {
    return indicator === 'SUCCESS' ? 'success' : indicator === 'PARTIAL_SUCCESS' ? 'warning' : indicator === 'FAILURE' ? 'danger' : 'info';
  }
}

import { DatePipe } from '@angular/common';
import { Component, inject, OnDestroy, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ClrTimelineLayout, ClrTimelineModule, ClrTimelineStepState } from '@clr/angular/timeline';
import { ClrSignpostModule } from '@clr/angular/popover/signpost';
import { ClrIfOpen } from '@clr/angular/popover/common';
import { checkCircleIcon, ClarityIcons, ClrIcon, eyeIcon, helpInfoIcon, printerIcon, timesCircleIcon, warningStandardIcon } from '@clr/angular/icon';
import { ResultDetailsService, type ResultAction, type ResultDetails, type ResultPath } from '../../services/result-details';

@Component({
  imports: [RouterLink, DatePipe, ClrTimelineModule, ClrSignpostModule, ClrIfOpen, ClrIcon],
  templateUrl: './live-result-details.html',
  styleUrl: './live-result-details.css',
})
export class LiveResultDetails implements OnDestroy {
  readonly vertical = ClrTimelineLayout.VERTICAL;
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(ResultDetailsService);
  private urls: string[] = [];
  private sequence = 0;
  readonly details = signal<ResultDetails | null>(null);
  readonly screenshots = signal<Record<number, string>>({});
  readonly loading = signal(true);
  readonly error = signal('');
  readonly printing = signal<string | null>(null);
  readonly printError = signal('');
  readonly application = Number(this.route.snapshot.paramMap.get('applicationId'));
  readonly stage = Number(this.route.snapshot.paramMap.get('stageId'));
  readonly runId = Number(this.route.snapshot.paramMap.get('testRunId'));

  constructor() { ClarityIcons.addIcons(eyeIcon, printerIcon, checkCircleIcon, timesCircleIcon, warningStandardIcon, helpInfoIcon); void this.load(); }

  async print(href: string, name: string): Promise<void> {
    if (this.printing()) return;
    this.printing.set(name);
    this.printError.set('');
    try {
      const pdf = await this.service.print(href);
      const url = URL.createObjectURL(pdf);
      const link = document.createElement('a');
      link.href = url;
      link.download = name + '.pdf';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      this.printError.set('The PDF could not be generated. Please try again.');
    } finally {
      this.printing.set(null);
    }
  }

  async load(): Promise<void> {
    const sequence = ++this.sequence;
    this.loading.set(true);
    this.error.set('');
    this.details.set(null);
    this.releaseScreenshots();
    try {
      if (![this.application, this.stage, this.runId].every(id => Number.isSafeInteger(id) && id > 0)) throw new Error('Invalid route');
      const details = await this.service.load(this.application, this.stage, this.runId);
      if (sequence !== this.sequence) return;
      const screenshots: Record<number, string> = {};
      for (const set of details.sets) for (const path of set.paths) for (const action of path.actions) {
        if (action.screenshot && action.data.id) {
          const url = URL.createObjectURL(action.screenshot);
          this.urls.push(url);
          screenshots[action.data.id] = url;
        }
      }
      this.screenshots.set(screenshots);
      this.details.set(details);
    } catch {
      if (sequence === this.sequence) this.error.set('Test result details could not be loaded.');
    } finally {
      if (sequence === this.sequence) this.loading.set(false);
    }
  }

  outcome(actions: ResultAction[]): string {
    if (!actions.length) return 'Unknown';
    if (actions.some(action => action.data.resultType === 'TECHNICAL_FAILURE' || action.data.resultType === 'VALIDATION_FAILURE')) return 'Failure';
    if (actions.every(action => action.data.resultType === 'SUCCESS')) return 'Success';
    return 'Partial success';
  }

  timelineState(result: string | undefined): ClrTimelineStepState {
    switch (result) {
      case 'SUCCESS': return ClrTimelineStepState.SUCCESS;
      case 'VALIDATION_FAILURE':
      case 'TECHNICAL_FAILURE': return ClrTimelineStepState.ERROR;
      default: return ClrTimelineStepState.NOT_STARTED;
    }
  }

  setOutcome(paths: ResultPath[]): string {
    if (!paths.length) return 'Unknown';
    const outcomes = paths.map(path => this.outcome(path.actions));
    if (outcomes.every(outcome => outcome === 'Success')) return 'Success';
    if (outcomes.every(outcome => outcome === 'Failure')) return 'Failure';
    if (outcomes.some(outcome => outcome === 'Unknown')) return 'Unknown';
    return 'Partial success';
  }

  outcomeIcon(outcome: string): string {
    switch (outcome) {
      case 'Success': return 'check-circle';
      case 'Failure': return 'times-circle';
      case 'Partial success': return 'warning-standard';
      default: return 'help-info';
    }
  }

  ngOnDestroy(): void { this.sequence++; this.releaseScreenshots(); }
  private releaseScreenshots(): void {
    this.urls.forEach(url => URL.revokeObjectURL(url));
    this.urls = [];
    this.screenshots.set({});
  }
}

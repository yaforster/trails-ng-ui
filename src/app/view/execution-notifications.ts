import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ClrAlertModule } from '@clr/angular';
import { TestPlanExecution } from '../services/test-plan-execution';

@Component({
  selector: 'app-execution-notifications',
  imports: [RouterLink, ClrAlertModule],
  template: `
    @for (notice of execution.notices(); track notice.id) {
      <clr-alert [clrAlertType]="notice.kind" [clrAlertClosable]="true"
        clrCloseButtonAriaLabel="Dismiss notification" (clrAlertClosedChange)="execution.dismiss(notice.id)">
        <clr-alert-item>
          <span class="alert-text">{{notice.message}}</span>
          @if (notice.resultRoute) {
            <div class="alert-actions"><a class="alert-action" [routerLink]="notice.resultRoute">View result</a></div>
          }
        </clr-alert-item>
      </clr-alert>
    }
  `,
  styles: [`
    :host { position: fixed; z-index: 1100; top: var(--layout-gap); left: 50%; transform: translateX(-50%);
      display: flex; flex-direction: column; gap: var(--space-sm); pointer-events: none;
      width: max-content; max-width: calc(100vw - 2 * var(--page-padding)); }
    clr-alert { pointer-events: auto; }
  `],
})
export class ExecutionNotifications {
  readonly execution = inject(TestPlanExecution);
}

import { inject, Injectable, signal } from '@angular/core';
import { ApiTransport } from './api-transport';
import { ExecutionEvents } from './execution-events';
import type { RunTestData, TestExecutionAccepted, TestPlanRunDefinition, PersistedTestRunResult } from '../generated/hateoas/types.gen';

const runTestEndpoint = '/api/test' satisfies RunTestData['url'];

export interface ExecutionNotice {
  id: string;
  message: string;
  kind: 'info' | 'success' | 'warning' | 'danger';
}

@Injectable({ providedIn: 'root' })
export class TestPlanExecution {
  private readonly transport = inject(ApiTransport);
  private readonly events = inject(ExecutionEvents);
  private readonly noticesState = signal<ExecutionNotice[]>([]);
  readonly notices = this.noticesState.asReadonly();

  async start(definition: TestPlanRunDefinition): Promise<TestExecutionAccepted> {
    const response = await this.transport.request<TestExecutionAccepted>({
      path: runTestEndpoint,
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(definition),
    });
    if (response.status !== 202 || !response.data.executionId) throw new Error('Invalid acceptance');
    const id = response.data.executionId;
    const href = response.data._links?.['events']?.href;
    this.update({ id, kind: 'info', message: 'Test run accepted.' });
    if (href) void this.follow(id, href);
    else this.update({ id, kind: 'warning', message: 'Test run accepted, but its event stream is unavailable.' });
    return response.data;
  }

  dismiss(id: string): void {
    this.noticesState.update(notices => notices.filter(notice => notice.id !== id));
  }

  private async follow(id: string, href: string): Promise<void> {
    try {
      for await (const event of this.events.follow(id, href, new AbortController().signal)) {
        if (event.kind === 'failed') {
          this.update({ id, kind: 'danger', message: 'Test execution failed due to a technical error.' });
        } else if (event.kind === 'completed') {
          await this.loadResult(id, event.result);
        }
      }
    } catch {
      this.update({ id, kind: 'warning', message: 'The test run was accepted, but its result could not be monitored.' });
    }
  }

  private async loadResult(id: string, href?: string): Promise<void> {
    if (!href) {
      this.update({ id, kind: 'warning', message: 'Test execution completed, but its result link is unavailable.' });
      return;
    }
    try {
      const result = await this.transport.request<PersistedTestRunResult>({ href });
      switch (result.data.indicator) {
        case 'SUCCESS': this.update({ id, kind: 'success', message: 'Test run passed.' }); break;
        case 'FAILURE': this.update({ id, kind: 'danger', message: 'Test run failed.' }); break;
        case 'PARTIAL_SUCCESS': this.update({ id, kind: 'warning', message: 'Test run completed with partial success.' }); break;
        default: throw new Error('Missing result indicator');
      }
    } catch {
      this.update({ id, kind: 'warning', message: 'Test execution completed, but its result could not be loaded.' });
    }
  }

  private update(notice: ExecutionNotice): void {
    this.noticesState.update(notices => [...notices.filter(item => item.id !== notice.id), notice]);
  }
}

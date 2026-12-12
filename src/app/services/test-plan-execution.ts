import { inject, Injectable, signal } from '@angular/core';
import { ApiTransport } from './api-transport';
import { ExecutionEvents } from './execution-events';
import { WorkspaceContext, type WorkspaceSelection } from './workspace-context';
import type { GetTestRunData, RunTestData, TestExecutionsAccepted, TestPlanRunDefinition, PersistedTestRunResult } from '../generated/hateoas/types.gen';

const runTestEndpoint = '/api/test' satisfies RunTestData['url'];
const resultEndpoint = '/api/testruns/{applicationId}/{stageId}/{testRunId}' satisfies GetTestRunData['url'];

export interface ExecutionNotice {
  id: string;
  message: string;
  kind: 'info' | 'success' | 'warning' | 'danger';
  resultRoute?: (string | number)[];
}

@Injectable({ providedIn: 'root' })
export class TestPlanExecution {
  private readonly transport = inject(ApiTransport);
  private readonly events = inject(ExecutionEvents);
  private readonly context = inject(WorkspaceContext);
  private readonly streams = new Map<string, AbortController>();
  private generation = 0;
  private readonly noticesState = signal<ExecutionNotice[]>([]);
  readonly notices = this.noticesState.asReadonly();

  async start(definition: TestPlanRunDefinition): Promise<TestExecutionsAccepted> {
    const selection = this.context.selection();
    const generation = this.generation;
    const requestedIds = definition.testPlanIDs ?? [];
    if (requestedIds.length === 0) throw new Error('At least one test plan is required');
    const response = await this.transport.request<TestExecutionsAccepted>({
      path: runTestEndpoint,
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(definition),
      nonFatalStatuses: [503],
    });
    const acceptedExecutions = response.data.executions;
    if (response.status !== 202 || !Array.isArray(acceptedExecutions)
      || acceptedExecutions.length !== requestedIds.length) {
      throw new Error('Invalid acceptance');
    }
    if (generation !== this.generation) return response.data;
    const requestedIdsSet = new Set(requestedIds);
    const acceptedIds = acceptedExecutions.map(execution => execution.testPlanID);
    if (new Set(acceptedIds).size !== requestedIdsSet.size
      || acceptedIds.some(id => !requestedIdsSet.has(id))) throw new Error('Invalid acceptance');
    for (const execution of acceptedExecutions) {
      const { executionId: id, testPlanID, _links: links } = execution;
      if (!id) throw new Error('Invalid acceptance');
      const href = links?.['events']?.href;
      this.update({ id, kind: 'info', message: `Test plan ${testPlanID} run accepted.` });
      if (href) void this.follow(id, href, selection);
      else this.update({ id, kind: 'warning', message: 'Test run accepted, but its event stream is unavailable.' });
    }
    return response.data;
  }

  dismiss(id: string): void {
    this.noticesState.update(notices => notices.filter(notice => notice.id !== id));
  }

  clear(): void {
    this.generation++;
    this.streams.forEach(controller => controller.abort());
    this.streams.clear();
    this.noticesState.set([]);
  }

  private async follow(id: string, href: string, selection: WorkspaceSelection): Promise<void> {
    const controller = new AbortController();
    this.streams.set(id, controller);
    try {
      for await (const event of this.events.follow(id, href, controller.signal)) {
        if (controller.signal.aborted) return;
        if (event.kind === 'failed') {
          await this.reportTechnicalFailure(id, controller.signal, event.result);
        } else if (event.kind === 'completed') {
          await this.loadResult(id, event.testRunId, selection, controller.signal, event.result);
        }
      }
    } catch {
      this.update({ id, kind: 'warning', message: 'The test run was accepted, but its result could not be monitored.' }, controller.signal);
    } finally {
      if (this.streams.get(id) === controller) this.streams.delete(id);
    }
  }

  private async loadResult(id: string, runId: number, selection: WorkspaceSelection, signal: AbortSignal,
    href?: string): Promise<void> {
    const route = this.scopedResultRoute(selection, runId);
    if (!href && !route) {
      this.update({ id, kind: 'warning', message: 'Test execution completed, but its result link is unavailable.' }, signal);
      return;
    }
    try {
      const path = route ? resultEndpoint.replace('{applicationId}', String(selection.applicationId))
        .replace('{stageId}', String(selection.stageId)).replace('{testRunId}', String(runId)) : '';
      const result = await this.transport.request<PersistedTestRunResult>(href ? {href, signal} : {path, signal});
      let notice: ExecutionNotice;
      switch (result.data.indicator) {
        case 'SUCCESS': notice = { id, kind: 'success', message: 'Test run passed.' }; break;
        case 'FAILURE': notice = { id, kind: 'danger', message: 'Test run failed.' }; break;
        case 'PARTIAL_SUCCESS': notice = { id, kind: 'warning', message: 'Test run completed with partial success.' }; break;
        default: throw new Error('Missing result indicator');
      }
      this.update(route ? {...notice, resultRoute: route} : this.withResultRoute(notice, result.data), signal);
    } catch {
      this.update({ id, kind: 'warning', message: 'Test execution completed, but its result could not be loaded.',
        ...(route ? {resultRoute: route} : {}) }, signal);
    }
  }

  private scopedResultRoute(selection: WorkspaceSelection, runId: number): (string | number)[] | undefined {
    const {applicationId, stageId} = selection;
    if (![applicationId, stageId, runId].every(value => Number.isSafeInteger(value) && value! > 0)) return undefined;
    return ['/test-results', applicationId!, stageId!, runId];
  }

  private async reportTechnicalFailure(id: string, signal: AbortSignal, href?: string): Promise<void> {
    const notice: ExecutionNotice = { id, kind: 'danger', message: 'Test execution failed due to a technical error.' };
    if (!href) { this.update(notice, signal); return; }
    try {
      const result = await this.transport.request<PersistedTestRunResult>({ href, signal });
      this.update(this.withResultRoute(notice, result.data), signal);
    } catch { this.update(notice, signal); }
  }

  private withResultRoute(notice: ExecutionNotice, result: PersistedTestRunResult): ExecutionNotice {
    const { applicationId, stageId, id } = result;
    if (![applicationId, stageId, id].every(value => Number.isSafeInteger(value) && value! > 0)) return notice;
    return {...notice, resultRoute: ['/test-results', applicationId!, stageId!, id!]};
  }

  private update(notice: ExecutionNotice, signal?: AbortSignal): void {
    if (signal?.aborted) return;
    this.noticesState.update(notices => [...notices.filter(item => item.id !== notice.id), notice]);
  }
}

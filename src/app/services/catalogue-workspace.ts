import { effect, inject, Injectable, signal } from '@angular/core';
import type { Application, Deployment, Element, PersistedTestRunResult, Stage, TestDataSet, TestPlan } from '../generated/hateoas/types.gen';
import { DataManagement } from './data-management';
import { WorkspaceContext } from './workspace-context';

export interface CatalogueRow {
  id: number;
  label?: string;
  name?: string;
  retired?: boolean;
  timestamp?: string;
  indicator?: string;
  applicationId?: number;
  stageId?: number;
  type?: string;
  locatorString?: string;
  version?: string;
  deployedAt?: string;
}
export interface CatalogueSelection {
  applicationId: number | null;
  stageId: number | null;
  section: string;
  results: boolean;
}

const newestFirst = (rows: CatalogueRow[]) => [...rows].sort((a, b) => b.id - a.id);

function catalogueRows<T extends { id?: number }>(records: T[]): CatalogueRow[] {
  return records.map(record => {
    const id = record.id;
    if (!Number.isSafeInteger(id) || id === undefined || id < 1) {
      throw new Error('The server returned a catalogue record without a valid ID.');
    }
    return { ...record, id };
  });
}

@Injectable({ providedIn: 'root' })
export class CatalogueWorkspace {
  private readonly data = inject(DataManagement);
  private readonly context = inject(WorkspaceContext);
  private readonly view = signal({ section: 'elements', results: false });
  private readonly refreshVersion = signal(0);
  private request = 0;
  private applicationsLoaded = false;
  private applicationsRequest?: Promise<CatalogueRow[]>;
  private readonly stagesByApplication = new Map<number, CatalogueRow[]>();
  private readonly stageRequests = new Map<number, Promise<CatalogueRow[]>>();
  readonly applications = signal<CatalogueRow[]>([]);
  readonly stages = signal<CatalogueRow[]>([]);
  readonly rows = signal<CatalogueRow[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');

  constructor() {
    effect(() => {
      const { applicationId, stageId } = this.context.selection();
      const { section, results } = this.view();
      this.refreshVersion();
      void this.loadSelection({ applicationId, stageId, section, results });
    });
  }

  async applicationOptions(): Promise<CatalogueRow[]> {
    return (await this.loadApplications()).filter(application => application.retired !== true);
  }

  async stageOptions(applicationId: number): Promise<CatalogueRow[]> {
    return (await this.loadStages(applicationId)).filter(stage => stage.retired !== true);
  }

  selectView(section: string, results: boolean): void {
    const current = this.view();
    if (current.section === section && current.results === results) return;
    this.view.set({ section, results });
  }

  reload(): void {
    this.refreshVersion.update(version => version + 1);
  }

  private async loadSelection(selection: CatalogueSelection): Promise<void> {
    const request = ++this.request;
    this.beginLoading();
    try {
      await this.loadApplications();
      if (!this.isCurrent(request) || !selection.applicationId) return;
      const stages = await this.loadStages(selection.applicationId);
      if (this.isCurrent(request)) this.stages.set(stages);
      if (!this.isCurrent(request) || !selection.stageId) return;
      const rows = await this.loadSelectedRecords(selection);
      if (this.isCurrent(request)) this.rows.set(newestFirst(rows));
    } catch {
      if (this.isCurrent(request)) this.error.set('The catalogue could not be loaded.');
    } finally {
      if (this.isCurrent(request)) this.loading.set(false);
    }
  }

  private beginLoading(): void {
    this.loading.set(true);
    this.error.set('');
    this.rows.set([]);
  }

  private loadApplications(): Promise<CatalogueRow[]> {
    if (this.applicationsLoaded) return Promise.resolve(this.applications());
    if (!this.applicationsRequest) {
      this.applicationsRequest = this.data.applications()
        .then(catalogueRows<Application>)
        .then(newestFirst)
        .then(applications => {
          this.applications.set(applications);
          this.applicationsLoaded = true;
          return applications;
        })
        .finally(() => { this.applicationsRequest = undefined; });
    }
    return this.applicationsRequest;
  }

  private loadStages(applicationId: number): Promise<CatalogueRow[]> {
    const cached = this.stagesByApplication.get(applicationId);
    if (cached) return Promise.resolve(cached);
    const pending = this.stageRequests.get(applicationId);
    if (pending) return pending;
    const request = this.data.stages(applicationId)
      .then(catalogueRows<Stage>)
      .then(newestFirst)
      .then(stages => {
        this.stagesByApplication.set(applicationId, stages);
        return stages;
      })
      .finally(() => { this.stageRequests.delete(applicationId); });
    this.stageRequests.set(applicationId, request);
    return request;
  }

  private loadSelectedRecords(selection: CatalogueSelection): Promise<CatalogueRow[]> {
    const applicationId = selection.applicationId!;
    const stageId = selection.stageId!;
    if (selection.results) return this.data.testRuns(applicationId, stageId).then(catalogueRows<PersistedTestRunResult>);
    switch (selection.section) {
      case 'elements': return this.data.elements(applicationId, stageId).then(catalogueRows<Element>);
      case 'plans': return this.data.plans(applicationId, stageId).then(catalogueRows<TestPlan>);
      case 'deployments': return this.data.deployments(applicationId, stageId).then(catalogueRows<Deployment>);
      default: return this.data.testData().then(catalogueRows<TestDataSet>);
    }
  }

  private isCurrent(request: number): boolean { return request === this.request; }
}

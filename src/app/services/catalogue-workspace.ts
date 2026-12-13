import { effect, inject, Injectable, signal } from '@angular/core';
import type { Application, PersistedTestRunResult, Stage } from '../generated/hateoas/types.gen';
import { DataManagement } from './data-management';
import { WorkspaceContext } from './workspace-context';

export interface CatalogueRow {
  _links?: import('../generated/hateoas/types.gen').Links;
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
  tags?: Array<{ id: number; label: string }>;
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
  private contextVersion = 0;
  private applicationsRequest?: Promise<CatalogueRow[]>;
  private readonly stagesByApplication = new Map<number, CatalogueRow[]>();
  private readonly stageCreationHrefs = new Map<number, string | null>();
  private readonly stageRequests = new Map<number, Promise<CatalogueRow[]>>();
  readonly applications = signal<CatalogueRow[]>([]);
  readonly applicationCreationHref = signal<string | null>(null);
  readonly stages = signal<CatalogueRow[]>([]);
  readonly stageCreationHref = signal<string | null>(null);
  readonly rows = signal<CatalogueRow[]>([]);
  readonly recordCreationHref = signal<string | null>(null);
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
    this.view.set({ ...current, section, results });
  }

  reload(): void {
    this.refreshVersion.update(version => version + 1);
  }

  reloadContexts(): void {
    this.clearCachedContexts();
    this.reload();
  }

  private clearCachedContexts(): void {
    this.contextVersion++;
    this.request++;
    this.applicationsLoaded = false;
    this.applicationsRequest = undefined;
    this.stagesByApplication.clear();
    this.stageCreationHrefs.clear();
    this.stageRequests.clear();
    this.applications.set([]);
    this.stages.set([]);
    this.rows.set([]);
    this.applicationCreationHref.set(null);
    this.stageCreationHref.set(null);
    this.recordCreationHref.set(null);
  }

  private async loadSelection(selection: CatalogueSelection): Promise<void> {
    const request = ++this.request;
    this.beginLoading();
    try {
      await this.loadApplications();
      if (!this.isCurrent(request) || !selection.applicationId) return;
      const stages = await this.loadStages(selection.applicationId);
      if (this.isCurrent(request)) {
        this.stages.set(stages);
        this.stageCreationHref.set(this.stageCreationHrefs.get(selection.applicationId) ?? null);
      }
      if (!this.isCurrent(request) || !selection.stageId) return;
      const rows = await this.loadSelectedRecords(selection, request);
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
    this.recordCreationHref.set(null);
    this.stageCreationHref.set(null);
  }

  private loadApplications(): Promise<CatalogueRow[]> {
    if (this.applicationsLoaded) return Promise.resolve(this.applications());
    if (!this.applicationsRequest) {
      const version = this.contextVersion;
      this.applicationsRequest = this.data.applicationCatalogue()
        .then(catalogue => {
          if (version === this.contextVersion) this.applicationCreationHref.set(catalogue.creationHref);
          return catalogueRows<Application>(catalogue.records);
        })
        .then(newestFirst)
        .then(applications => {
          if (version === this.contextVersion) {
            this.applications.set(applications);
            this.applicationsLoaded = true;
          }
          return applications;
        })
        .finally(() => { if (version === this.contextVersion) this.applicationsRequest = undefined; });
    }
    return this.applicationsRequest;
  }

  private loadStages(applicationId: number): Promise<CatalogueRow[]> {
    const cached = this.stagesByApplication.get(applicationId);
    if (cached) return Promise.resolve(cached);
    const pending = this.stageRequests.get(applicationId);
    if (pending) return pending;
    const version = this.contextVersion;
    const request = this.data.stageCatalogue(applicationId)
      .then(catalogue => {
        if (version === this.contextVersion) this.stageCreationHrefs.set(applicationId, catalogue.creationHref);
        return catalogueRows<Stage>(catalogue.records);
      })
      .then(newestFirst)
      .then(stages => {
        if (version === this.contextVersion) this.stagesByApplication.set(applicationId, stages);
        return stages;
      })
      .finally(() => { if (version === this.contextVersion) this.stageRequests.delete(applicationId); });
    this.stageRequests.set(applicationId, request);
    return request;
  }

  private async loadSelectedRecords(selection: CatalogueSelection, request: number): Promise<CatalogueRow[]> {
    const applicationId = selection.applicationId!;
    const stageId = selection.stageId!;
    if (selection.results) return this.data.testRuns(applicationId, stageId).then(catalogueRows<PersistedTestRunResult>);
    switch (selection.section) {
      case 'elements': return this.loadSelectedCatalogue(this.data.elementCatalogue(applicationId, stageId), request);
      case 'plans': return this.loadSelectedCatalogue(this.data.testPlanCatalogue(applicationId, stageId), request);
      case 'deployments': return this.loadSelectedCatalogue(this.data.deployments(applicationId, stageId), request);
      case 'tags': return [];
      default: return this.loadSelectedCatalogue(this.data.testDataCatalogue(), request);
    }
  }

  private async loadSelectedCatalogue<T extends { id?: number }>(
    request: Promise<{records: T[]; creationHref: string | null}>,
    sequence: number,
  ): Promise<CatalogueRow[]> {
    const catalogue = await request;
    if (this.isCurrent(sequence)) this.recordCreationHref.set(catalogue.creationHref);
    return catalogueRows<T>(catalogue.records);
  }

  private isCurrent(request: number): boolean { return request === this.request; }
}

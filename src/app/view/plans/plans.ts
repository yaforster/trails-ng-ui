import { applicationIcon, archiveIcon, ClarityIcons, ClrIcon, eyeIcon, layersIcon, playIcon, plusIcon, unarchiveIcon } from '@clr/angular/icon';
import { LucideChartPie, LucideDiagramFlowHorizontal, LucidePackageArrowBendUpLeft } from '@lucide/angular';
import { ClrTreeViewModule } from '@clr/angular/data/tree-view';
import { ClrButtonGroupModule } from '@clr/angular/button';
import { ClrDatagridModule } from '@clr/angular/data/datagrid';
import { Component, computed, effect, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { DataManagement } from '../../services/data-management';
import { ElementDetails } from './element-details';
import { RunDialog } from './run-dialog';
import { ElementWizard } from './element-wizard';
import { TestPlanExecution } from '../../services/test-plan-execution';
import { WorkspaceContext } from '../../services/workspace-context';
import { DatePipe } from '@angular/common';

ClarityIcons.addIcons(applicationIcon, layersIcon, eyeIcon, archiveIcon, unarchiveIcon, playIcon, plusIcon);

type Row = { id: number; label?: string; name?: string; retired?: boolean; timestamp?: string; [key: string]: unknown };
const sortRows = (rows: Row[]) => [...rows].sort((a, b) => b.id - a.id);

@Component({
  imports: [RouterLink, ClrIcon, ClrButtonGroupModule, ClrDatagridModule, ClrTreeViewModule, LucideChartPie, LucideDiagramFlowHorizontal, LucidePackageArrowBendUpLeft, ElementDetails, ElementWizard, RunDialog, DatePipe],
  templateUrl: './plans.html',
  styleUrl: './plans.css',
})
export class Plans {
  private readonly api = inject(DataManagement);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly params = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });
  private readonly routeUrl = toSignal(this.router.events.pipe(
    filter(event => event instanceof NavigationEnd),
    map(() => this.router.url),
    startWith(this.router.url),
  ), { initialValue: this.router.url });
  readonly resultsView = computed(() => this.routeUrl().startsWith('/test-results'));
  private loadSequence = 0;
  private applicationsLoaded = false;
  private stagesForApplication: number | null = null;
  readonly collapsedApplication = signal<number | null>(null);
  readonly sections = [
    {key: 'elements', label: 'Elements'}, {key: 'plans', label: 'Test plans'},
    {key: 'test-data', label: 'Shared test data'}, {key: 'deployments', label: 'Deployments'},
  ] as const;
  readonly applications = signal<Row[]>([]);
  readonly stages = signal<Row[]>([]);
  readonly rows = signal<Row[]>([]);
  readonly runDialog = viewChild.required(RunDialog);
  readonly elementWizard = viewChild.required(ElementWizard);
  readonly execution = inject(TestPlanExecution);
  private readonly context = inject(WorkspaceContext);
  readonly search = signal('');
  readonly statusFilter = signal('active');
  readonly visibleRows = computed(() => {
    const query = this.search().trim().toLocaleLowerCase();
    const status = this.statusFilter();
    const rows = this.rows().filter(row => {
      const matchesSearch = (this.resultsView() ? [row.id] : [row.id, row.label, row.name, row.type, row.locatorString, row.version, row.deployedAt])
        .some(value => value != null && String(value).toLocaleLowerCase().includes(query));
      const matchesStatus = this.resultsView() || this.section() === 'deployments' || status === 'all' ||
        (status === 'retired' ? row.retired === true : row.retired !== true);
      return matchesSearch && matchesStatus;
    });
    return this.resultsView()
      ? rows.sort((a, b) => String(b.timestamp ?? '').localeCompare(String(a.timestamp ?? '')))
      : rows;
  });
  readonly loading = signal(true);
  readonly error = signal('');
  readonly applicationId = computed(() => Number(this.params().get('applicationId')) || null);
  readonly stageId = computed(() => Number(this.params().get('stageId')) || null);
  readonly section = computed(() => this.params().get('section') ?? 'elements');
  readonly addLabel = computed(() => {
    switch (this.section()) {
      case 'plans': return 'Add test plan';
      case 'test-data': return 'Add test data set';
      case 'deployments': return 'Add deployment';
      default: return 'Add element';
    }
  });
  readonly recordId = computed(() => Number(this.params().get('recordId')) || null);

  constructor() {
    effect(() => {
      this.context.select(this.applicationId(), this.stageId());
      void this.load();
    });
  }
  async load() {
    const sequence = ++this.loadSequence;
    const application = this.applicationId();
    const stage = this.stageId();
    const section = this.section();
    const resultsView = this.resultsView();
    this.loading.set(true); this.error.set('');
    this.rows.set([]);
    try {
      if (!this.applicationsLoaded) {
        const applications = await this.api.applications() as Row[];
        if (sequence !== this.loadSequence) return;
        this.applications.set(sortRows(applications));
        this.applicationsLoaded = true;
      }
      if (application !== this.stagesForApplication) {
        this.stages.set([]);
        this.stagesForApplication = null;
      }
      if (!application) return;
      if (this.stagesForApplication !== application) {
        const stages = await this.api.stages(application) as Row[];
        if (sequence !== this.loadSequence) return;
        this.stages.set(sortRows(stages));
        this.stagesForApplication = application;
      }
      if (!stage) return;
      const rows = await (resultsView ? this.api.testRuns(application, stage) : this.loadSection(application, stage, section)) as Row[];
      if (sequence === this.loadSequence) this.rows.set(sortRows(rows));
    } catch {
      if (sequence === this.loadSequence) this.error.set('The catalogue could not be loaded.');
    } finally {
      if (sequence === this.loadSequence) this.loading.set(false);
    }
  }
  private loadSection(application: number, stage: number, section: string) {
    switch (section) {
      case 'elements': return this.api.elements(application, stage);
      case 'plans': return this.api.plans(application, stage);
      case 'deployments': return this.api.deployments(application, stage);
      default: return this.api.testData();
    }
  }
  url(section: string, record?: number) {
    const base = ['/data/applications', this.applicationId(), 'stages', this.stageId(), section];
    return record === undefined ? base : [...base, record];
  }
  isExpanded(id: number) { return this.applicationId() === id && this.collapsedApplication() !== id; }
  setExpanded(id: number, expanded: boolean) {
    if (expanded && this.applicationId() !== id) {
      this.collapsedApplication.set(null);
      void this.router.navigate([this.resultsView() ? '/test-results/applications' : '/data/applications', id]);
    } else {
      this.collapsedApplication.set(expanded ? null : id);
    }
  }
  selectApplication(id: number) {
    if (this.applicationId() === id) {
      this.collapsedApplication.set(this.isExpanded(id) ? id : null);
      return;
    }
    this.collapsedApplication.set(null);
    void this.router.navigate([this.resultsView() ? '/test-results/applications' : '/data/applications', id]);
  }
  selectStage(id: number) {
    const base = [this.resultsView() ? '/test-results/applications' : '/data/applications', this.applicationId(), 'stages', id];
    void this.router.navigate(this.resultsView() ? base : [...base, this.section()]);
  }
  selectSection(section: string) {
    this.search.set('');
    this.statusFilter.set('active');
    void this.router.navigate(this.url(section));
  }
  openRun(row: Row, event: MouseEvent): void {
    this.runDialog().open({ id: row.id, label: row.label ?? 'Test plan ' + row.id }, event.currentTarget as HTMLElement);
  }
  openAdd(event: MouseEvent): void {
    const application = this.applicationId();
    const stage = this.stageId();
    if (this.section() === 'elements' && application && stage) {
      void this.elementWizard().open(application, stage, event.currentTarget as HTMLElement);
    }
  }
}

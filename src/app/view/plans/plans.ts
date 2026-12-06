import { applicationIcon, archiveIcon, ClarityIcons, ClrIcon, eyeIcon, layersIcon, playIcon, plusIcon, unarchiveIcon } from '@clr/angular/icon';
import { LucideChartPie, LucideDiagramFlowHorizontal, LucidePackageArrowBendUpLeft } from '@lucide/angular';
import { ClrTreeViewModule } from '@clr/angular/data/tree-view';
import { ClrAlertModule } from '@clr/angular';
import { ClrButtonGroupModule } from '@clr/angular/button';
import { ClrDatagridModule } from '@clr/angular/data/datagrid';
import { Component, computed, effect, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { CatalogueWorkspace, type CatalogueRow } from '../../services/catalogue-workspace';
import { ResultsGrid } from '../results/results-grid';
import { ElementDetails } from './element-details';
import { RunDialog } from './run-dialog';
import { ElementWizard } from './element-wizard';
import { TestPlanExecution } from '../../services/test-plan-execution';
import { WorkspaceContext } from '../../services/workspace-context';

ClarityIcons.addIcons(applicationIcon, layersIcon, eyeIcon, archiveIcon, unarchiveIcon, playIcon, plusIcon);

type Row = CatalogueRow;
type DataManagementRow = CatalogueRow & {
  gridLabel: string;
  gridContext: string;
};

function prepareDataManagementRow(row: CatalogueRow, section: string): DataManagementRow {
  const isDeployment = section === 'deployments';
  return {
    ...row,
    gridLabel: isDeployment ? row.version ?? '—' : row.label ?? row.name ?? '—',
    gridContext: isDeployment
      ? row.deployedAt ?? '—'
      : row.retired === true
        ? 'Retired'
        : row.retired === false
          ? 'Active'
          : '—',
  };
}

@Component({
  imports: [RouterLink, ClrIcon, ClrAlertModule, ClrButtonGroupModule, ClrDatagridModule, ClrTreeViewModule, LucideChartPie, LucideDiagramFlowHorizontal, LucidePackageArrowBendUpLeft, ElementDetails, ElementWizard, RunDialog, ResultsGrid],
  templateUrl: './plans.html',
  styleUrl: './plans.css',
})
export class Plans {
  private readonly catalogue = inject(CatalogueWorkspace);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly params = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });
  private readonly routeUrl = toSignal(this.router.events.pipe(
    filter(event => event instanceof NavigationEnd),
    map(() => this.router.url),
    startWith(this.router.url),
  ), { initialValue: this.router.url });
  readonly resultsView = computed(() => this.routeUrl().startsWith('/test-results'));
  readonly collapsedApplication = signal<number | null>(null);
  readonly sections = [
    {key: 'elements', label: 'Elements'}, {key: 'plans', label: 'Test plans'},
    {key: 'test-data', label: 'Shared test data'}, {key: 'deployments', label: 'Deployments'},
  ] as const;
  readonly applications = this.catalogue.applications;
  readonly stages = this.catalogue.stages;
  readonly rows = this.catalogue.rows;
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
  readonly dataManagementRows = computed(() =>
    this.visibleRows().map(row => prepareDataManagementRow(row, this.section())),
  );
  readonly loading = this.catalogue.loading;
  readonly error = this.catalogue.error;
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
      this.catalogue.selectView(this.section(), this.resultsView());
    });
  }
  load(): void {
    this.catalogue.reload();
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
    if (this.section() === 'plans' && application && stage) {
      event.preventDefault();
      event.stopPropagation();
      void this.router.navigate(['/test-plan-modeller', 'applications', application, 'stages', stage]);
      return;
    }
    if (this.section() === 'elements' && application && stage) {
      void this.elementWizard().open(application, stage, event.currentTarget as HTMLElement);
    }
  }

  openPlanModeller(row: Row): void {
    const application = this.applicationId();
    const stage = this.stageId();
    if (!application || !stage) return;
    void this.router.navigate(['/test-plan-modeller', 'applications', application, 'stages', stage], {
      queryParams: { planId: row.id },
    });
  }
}

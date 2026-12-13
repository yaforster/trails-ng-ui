import { applicationIcon, archiveIcon, ClarityIcons, ClrIcon, ellipsisVerticalIcon, eyeIcon, layersIcon, pencilIcon, playIcon, plusIcon, unarchiveIcon } from '@clr/angular/icon';
import { ClrDropdown, ClrDropdownModule } from '@clr/angular/popover/dropdown';
import { LucideChartPie, LucideDiagramFlowHorizontal, LucidePackageArrowBendUpLeft } from '@lucide/angular';
import { ClrTreeViewModule } from '@clr/angular/data/tree-view';
import { ClrAlertModule } from '@clr/angular';
import { ClrButtonGroupModule } from '@clr/angular/button';
import { ClrDatagridModule } from '@clr/angular/data/datagrid';
import { ClrCheckboxModule } from '@clr/angular/forms/checkbox';
import { Component, computed, effect, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { CatalogueWorkspace, type CatalogueRow } from '../../services/catalogue-workspace';
import { ResultsGrid } from '../results/results-grid';
import { ElementDetails } from './element-details';
import { RunDialog } from './run-dialog';
import { ElementWizard } from './element-wizard';
import { WorkspaceContext } from '../../services/workspace-context';
import { CatalogueActions, type CatalogueAction } from '../../services/catalogue-actions';
import { CatalogueActionDialog } from './catalogue-action-dialog';
import { DeploymentDialog } from './deployment-dialog';
import { ContextDialog } from './context-dialog';
import { ElementEditDialog } from './element-edit-dialog';
import { TestDataDialogComponent } from '../../features/test-data/test-data-dialog.component';
import { TagsPanel } from '../../features/tags/tags-panel.component';
import { TagAssignmentDialog } from '../../features/tags/tag-assignment-dialog.component';
import { TagManagement } from '../../features/tags/tag-management.service';
import type { TagResource } from '../../generated/hateoas/types.gen';
import { LucideTag } from '@lucide/angular';

ClarityIcons.addIcons(applicationIcon, layersIcon, eyeIcon, archiveIcon, unarchiveIcon, playIcon, plusIcon, pencilIcon, ellipsisVerticalIcon);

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

function matchesSelectedTags(row: CatalogueRow, selectedTagIds: number[], match: 'ANY' | 'ALL'): boolean {
  if (selectedTagIds.length === 0) return true;
  const rowTagIds = new Set((row.tags ?? []).map(tag => tag.id));
  return match === 'ALL'
    ? selectedTagIds.every(id => rowTagIds.has(id))
    : selectedTagIds.some(id => rowTagIds.has(id));
}

@Component({
  imports: [ClrDropdownModule, ContextDialog, ElementEditDialog, DeploymentDialog, TestDataDialogComponent, CatalogueActionDialog, RouterLink, ClrIcon, ClrAlertModule, ClrButtonGroupModule, ClrDatagridModule, ClrCheckboxModule, ClrTreeViewModule, LucideChartPie, LucideDiagramFlowHorizontal, LucidePackageArrowBendUpLeft, LucideTag, ElementDetails, ElementWizard, RunDialog, ResultsGrid, TagsPanel, TagAssignmentDialog],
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
  readonly showRetiredContexts = signal(false);
  readonly contextAction = signal<{kind: 'application' | 'stage'; id: number} | null>(null);
  readonly contextActionDialog = viewChild.required<CatalogueActionDialog>('contextActionDialog');
  readonly sections = [
    {key: 'elements', label: 'Elements'}, {key: 'plans', label: 'Test plans'},
    {key: 'test-data', label: 'Shared test data'}, {key: 'deployments', label: 'Deployments'}, {key: 'tags', label: 'Tags'},
  ] as const;
  readonly applications = this.catalogue.applications;
  readonly applicationCreationHref = this.catalogue.applicationCreationHref;
  readonly stages = this.catalogue.stages;
  readonly stageCreationHref = this.catalogue.stageCreationHref;
  readonly rows = this.catalogue.rows;
  readonly recordCreationHref = this.catalogue.recordCreationHref;
  readonly showAddButton = computed(() => this.section() !== 'tags' && this.recordCreationHref() !== null);
  readonly actions = inject(CatalogueActions);
  readonly elementEditDialog = viewChild.required(ElementEditDialog);
  readonly contextDialog = viewChild.required(ContextDialog);
  readonly deploymentDialog = viewChild.required(DeploymentDialog);
  readonly testDataDialog = viewChild.required(TestDataDialogComponent);
  readonly actionDialog = viewChild.required(CatalogueActionDialog);
  readonly runDialog = viewChild.required(RunDialog);
  readonly elementWizard = viewChild.required(ElementWizard);
  private readonly context = inject(WorkspaceContext);
  private readonly tagManagement = inject(TagManagement);
  readonly availableTags = signal<TagResource[]>([]);
  readonly selectedTagIds = signal<number[]>([]);
  readonly tagFilterLabel = computed(() => this.selectedTagIds().length === 0 ? 'All tags' : `${this.selectedTagIds().length} selected`);
  readonly tagMatch = signal<'ANY' | 'ALL'>('ANY');
  readonly tagAssignmentDialog = viewChild.required(TagAssignmentDialog);
  readonly search = signal('');
  readonly statusFilter = signal('active');
  readonly selectedPlanIds = signal<Set<number>>(new Set());
  readonly visibleRows = computed(() => {
    const query = this.search().trim().toLocaleLowerCase();
    const status = this.statusFilter();
    const selectedTagIds = this.selectedTagIds();
    const tagMatch = this.tagMatch();
    const rows = this.rows().filter(row => {
      const matchesSearch = (this.resultsView()
        ? [row.id, ...(row.tags ?? []).map(tag => tag.label)]
        : [row.id, row.label, row.name, row.type, row.locatorString, row.version, row.deployedAt,
          ...(row.tags ?? []).map(tag => tag.label)])
        .some(value => value != null && String(value).toLocaleLowerCase().includes(query));
      const matchesStatus = this.resultsView() || this.section() === 'deployments' || status === 'all' ||
        (status === 'retired' ? row.retired === true : row.retired !== true);
      const supportsTagFilter = this.resultsView() || this.section() === 'plans';
      const matchesTags = !supportsTagFilter || matchesSelectedTags(row, selectedTagIds, tagMatch);
      return matchesSearch && matchesStatus && matchesTags;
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
  readonly showCreateApplication = computed(() => this.applicationCreationHref() !== null);
  readonly showCreateStage = computed(() => {
    const application = this.applications().find(item => item.id === this.applicationId());
    return this.stageCreationHref() !== null && application?.retired !== true;
  });
  readonly section = computed(() => this.params().get('section') ??
    (this.routeUrl().startsWith('/data/tags') ? 'tags' : 'elements'));
  readonly addLabel = computed(() => {
    switch (this.section()) {
      case 'plans': return 'Add test plan';
      case 'test-data': return 'Add test data set';
      case 'deployments': return 'Add deployment';
      case 'tags': return 'Add tag';
      default: return 'Add element';
    }
  });
  readonly recordId = computed(() => Number(this.params().get('recordId')) || null);

  constructor() {
    effect(() => {
      const contextKey = `${this.applicationId() ?? ''}:${this.stageId() ?? ''}`;
      if (this.previousExecutionContext !== undefined && this.previousExecutionContext !== contextKey) {
        this.selectedPlanIds.set(new Set());
      }
      this.previousExecutionContext = contextKey;
      this.context.select(this.applicationId(), this.stageId());
      this.catalogue.selectView(this.section(), this.resultsView());
    });
    void this.loadActiveTags();
  }
  private previousExecutionContext?: string;
  reloadContexts(): void { this.catalogue.reloadContexts(); }
  openContextCreation(applicationId: number | null): void {
    const href = applicationId === null ? this.applicationCreationHref() : this.stageCreationHref();
    if (href) this.contextDialog().open(applicationId, href);
  }
  openContextAction(row: Row, kind: 'application' | 'stage'): void {
    this.contextAction.set({kind, id: row.id});
    void this.contextActionDialog().open(row, row.retired ? 'restore' : 'retire', this.applicationId() ?? 0, this.stageId() ?? 0);
  }
  showContextMenu(event: MouseEvent, menu: ClrDropdown): void {
    event.preventDefault();
    event.stopPropagation();
    menu.openAtPoint({x: event.clientX, y: event.clientY}, event.currentTarget as HTMLElement);
  }
  contextActionCompleted(): void {
    const target = this.contextAction();
    this.contextAction.set(null);
    this.catalogue.reloadContexts();
    const root = this.resultsView() ? '/test-results' : '/data';
    if (target?.kind === 'application' && target.id === this.applicationId()) void this.router.navigate([root]);
    else if (target?.kind === 'stage' && target.id === this.stageId()) void this.router.navigate([root, 'applications', this.applicationId()]);
  }
  load(): void {
    this.catalogue.reload();
  }
  async loadActiveTags(): Promise<void> {
    try { this.availableTags.set(await this.tagManagement.list({ includeRetired: false, search: '' })); }
    catch { this.availableTags.set([]); }
  }
  toggleTagSelection(tagId: number, selected: boolean): void {
    this.selectedTagIds.update(current => selected
      ? [...new Set([...current, tagId])].sort((left, right) => left - right)
      : current.filter(id => id !== tagId));
  }
  clearTagSelection(): void { this.selectedTagIds.set([]); }
  openTagAssignment(row: Row): void {
    const applicationId = this.applicationId();
    const stageId = this.stageId();
    if (applicationId && stageId) void this.tagAssignmentDialog().open(
      applicationId, stageId, row.id, row.label ?? `Test plan ${row.id}`, row.tags ?? [],
    );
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
    if (section === 'tags' && (!this.applicationId() || !this.stageId())) {
      void this.router.navigate(['/data/tags']);
    } else {
      void this.router.navigate(this.url(section));
    }
  }
  openRun(row: Row, event: MouseEvent): void {
    this.runDialog().open([{ id: row.id, label: row.label ?? 'Test plan ' + row.id }], event.currentTarget as HTMLElement);
  }

  togglePlanSelection(id: number, selected: boolean): void {
    this.selectedPlanIds.update(current => {
      const next = new Set(current);
      if (selected) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  isPlanSelected(id: number): boolean {
    return this.selectedPlanIds().has(id);
  }

  openSelectedPlans(event: MouseEvent): void {
    const selectedIds = this.selectedPlanIds();
    const plans = this.rows().filter(row => selectedIds.has(row.id))
      .map(row => ({ id: row.id, label: row.label ?? `Test plan ${row.id}` }));
    if (plans.length === selectedIds.size) this.runDialog().open(plans, event.currentTarget as HTMLElement);
  }
  openAdd(event: MouseEvent): void {
    if (this.section() === 'tags') return;
    const application = this.applicationId();
    const stage = this.stageId();
    if (this.section() === 'deployments' && application && stage) {
      const href = this.recordCreationHref();
      if (href) this.deploymentDialog().open(href);
      return;
    }
    if (this.section() === 'test-data') {
      const href = this.recordCreationHref();
      if (href) void this.testDataDialog().open(undefined, href);
      return;
    }
    if (this.section() === 'plans' && application && stage) {
      event.preventDefault();
      event.stopPropagation();
      if (this.recordCreationHref()) void this.router.navigate(['/test-plan-modeller', 'applications', application, 'stages', stage]);
      return;
    }
    if (this.section() === 'elements' && application && stage) {
      const href = this.recordCreationHref();
      if (href) void this.elementWizard().open(application, stage, event.currentTarget as HTMLElement, href);
    }
  }

  openCatalogueAction(row: Row, action: CatalogueAction): void {
    const application = this.applicationId();
    const stage = this.stageId();
    if (application && stage) void this.actionDialog().open(row, action, application, stage);
  }

  openStatistics(row: Row): void {
    void this.router.navigate(['/metrics'], { queryParams: {
      applicationId: this.applicationId(), stageId: this.stageId(), testPlanId: row.id,
    }});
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

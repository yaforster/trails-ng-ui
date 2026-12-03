import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, signal, untracked, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { TestPlanModellerWorkspace } from '../../services/test-plan-modeller';
import { TestPlanGraphValidationService } from '../../features/test-plan-modeller/test-plan-graph-validation.service';
import { TestPlanModellerGraphService, type ElementPaletteItem } from '../../features/test-plan-modeller/test-plan-modeller-graph.service';
import { utilityPaletteItems } from '../../features/test-plan-modeller/test-plan-modeller-palette';
import { TestPlanModellerCanvasComponent } from '../../features/test-plan-modeller/test-plan-modeller-canvas.component';
import { TestPlanModellerPaletteSidebarComponent } from '../../features/test-plan-modeller/test-plan-modeller-palette-sidebar.component';
import { CreateTestPlanDialogComponent } from '../../features/test-plan-modeller/create-test-plan-dialog.component';
import { TestPlanDefinitionPreviewDialogComponent } from '../../features/test-plan-modeller/test-plan-definition-preview-dialog.component';
import { WorkspaceContext } from '../../services/workspace-context';
import type { Element, TestPlanDefinition } from '../../generated/hateoas/types.gen';

const defaultPlanLabel = 'Modelled test plan';

@Component({
  selector: 'app-live-modeller',
  imports: [TestPlanModellerCanvasComponent, TestPlanModellerPaletteSidebarComponent,
    CreateTestPlanDialogComponent, TestPlanDefinitionPreviewDialogComponent],
  templateUrl: './live-modeller.html',
  styleUrl: './live-modeller.css',
  styles: [':host { display: flex; flex: 1 1 auto; flex-direction: column; min-width: 0; min-height: 0; }'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:fullscreenchange)': 'onFullscreenChange()' },
})
export class LiveModeller {
  private readonly route = inject(ActivatedRoute);
  private readonly document = inject<Document>(DOCUMENT);
  private readonly workspace = inject(TestPlanModellerWorkspace);
  private readonly validation = inject(TestPlanGraphValidationService);
  private readonly context = inject(WorkspaceContext);
  private readonly routeParams = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });
  private readonly queryParams = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  private readonly shell = viewChild.required<ElementRef<HTMLElement>>('modellerShell');
  private request = 0;
  private loadedKey = '';

  protected readonly graph = inject(TestPlanModellerGraphService);
  protected readonly utilityPaletteItems = utilityPaletteItems;
  protected readonly elements = signal<Element[]>([]);
  protected readonly testDataSets = signal<import('../../generated/hateoas/types.gen').TestDataSet[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly message = signal('');
  protected readonly saving = signal(false);
  protected readonly saveDialogOpen = signal(false);
  protected readonly saveName = signal('');
  protected readonly previewOpen = signal(false);
  protected readonly previewJson = signal('');
  protected readonly previewError = signal<string | null>(null);
  protected readonly fullscreen = signal(false);
  protected readonly sourcePlanId = signal<number | null>(null);
  protected readonly contextReady = computed(() => this.context.applicationId() !== null && this.context.stageId() !== null);
  protected readonly elementItems = computed<ElementPaletteItem[]>(() => this.elements().map(element => ({
    elementId: element.id ?? null,
    label: element.label ?? 'Unnamed element',
    locatorString: element.locatorString ?? '',
    locatorType: element.locatorType ?? '-',
    type: element.type ?? '-',
  })));
  protected readonly validationWarning = this.graph.testPlanDefinitionValidationError;
  protected readonly canSave = computed(() => this.contextReady() && this.graph.canSaveTestPlanDefinition() && !this.saving());
  protected readonly definitionFileName = computed(() =>
    `${this.graph.currentPlanLabel().trim().replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_') || 'test-plan-definition'}.json`);

  constructor() {
    effect(() => {
      const params = this.routeParams();
      const routeApplication = this.numberParam(params.get('applicationId'));
      const routeStage = this.numberParam(params.get('stageId'));
      const current = this.context.selection();
      const applicationId = routeApplication ?? current.applicationId;
      const stageId = routeStage ?? current.stageId;
      if (routeApplication && routeStage) untracked(() => this.context.select(routeApplication, routeStage));
      const planId = this.numberParam(this.queryParams().get('planId'));
      const key = `${applicationId ?? ''}:${stageId ?? ''}:${planId ?? ''}`;
      if (key !== this.loadedKey) untracked(() => void this.loadWorkspace(applicationId, stageId, planId, key));
    });
  }

  protected reload(): void {
    this.loadedKey = '';
    const selection = this.context.selection();
    void this.loadWorkspace(selection.applicationId, selection.stageId, this.sourcePlanId(), 'reload');
  }

  protected openSaveDialog(): void {
    if (!this.canSave()) return;
    this.message.set('');
    this.error.set('');
    this.saveName.set(this.graph.currentPlanLabel() === defaultPlanLabel ? '' : this.graph.currentPlanLabel());
    this.saveDialogOpen.set(true);
  }

  protected async saveTestPlan(): Promise<void> {
    const applicationId = this.context.applicationId();
    const stageId = this.context.stageId();
    const label = this.saveName().trim();
    if (!applicationId || !stageId || !label || !this.graph.canSaveTestPlanDefinition() || this.saving()) return;
    this.graph.updatePlanLabel(label);
    this.saving.set(true);
    this.error.set('');
    try {
      const created = await this.workspace.create(applicationId, stageId, this.graph.testPlanDefinition());
      this.saveDialogOpen.set(false);
      this.message.set(`Test plan “${created.label ?? label}” was created.`);
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'The test plan could not be saved.');
    } finally {
      this.saving.set(false);
    }
  }

  protected openDefinitionPreview(): void {
    this.previewJson.set(JSON.stringify(this.graph.testPlanDefinition(), null, 2));
    this.previewError.set(null);
    this.previewOpen.set(true);
  }

  protected importDefinition(json: string): void {
    try {
      const parsed: unknown = JSON.parse(json);
      if (!this.isTestPlanDefinition(parsed)) throw new Error('The JSON does not contain a valid test plan definition.');
      this.graph.importDefinition(parsed, this.elements());
      this.previewOpen.set(false);
      this.previewError.set(null);
      this.message.set('Test plan definition imported.');
    } catch (error) {
      this.previewError.set(error instanceof Error ? error.message : 'The test plan definition could not be imported.');
    }
  }

  protected async toggleFullscreen(): Promise<void> {
    if (this.document.fullscreenElement) await this.document.exitFullscreen();
    else await this.shell().nativeElement.requestFullscreen();
  }

  protected onFullscreenChange(): void {
    this.fullscreen.set(this.document.fullscreenElement === this.shell().nativeElement);
  }

  protected clearPreviewError(): void { this.previewError.set(null); }

  private async loadWorkspace(applicationId: number | null, stageId: number | null, planId: number | null, key: string): Promise<void> {
    const request = ++this.request;
    this.loadedKey = key;
    this.graph.reset();
    this.elements.set([]);
    this.testDataSets.set([]);
    this.sourcePlanId.set(planId);
    this.error.set('');
    this.message.set('');
    if (!applicationId || !stageId) { this.loading.set(false); return; }
    this.loading.set(true);
    try {
      const [resources] = await Promise.all([this.workspace.load(applicationId, stageId), this.validation.loadServerLimits()]);
      if (request !== this.request) return;
      this.elements.set(resources.elements);
      this.testDataSets.set(resources.testDataSets);
      if (planId) {
        const definition = await this.workspace.loadDefinition(applicationId, stageId, planId);
        if (request !== this.request) return;
        this.graph.importDefinition(definition, resources.elements);
        this.message.set(`Viewing “${definition.label ?? `test plan ${planId}`}”. Saving creates a new test plan.`);
      }
    } catch (error) {
      if (request === this.request) this.error.set(error instanceof Error ? error.message : 'The modeller could not be loaded.');
    } finally {
      if (request === this.request) this.loading.set(false);
    }
  }

  private numberParam(value: string | null): number | null {
    const number = Number(value);
    return Number.isSafeInteger(number) && number > 0 ? number : null;
  }

  private isTestPlanDefinition(value: unknown): value is TestPlanDefinition {
    if (!this.isRecord(value)) return false;
    const steps = value['testSteps'];
    const groups = value['groups'];
    return (steps === undefined || Array.isArray(steps) && steps.every(this.isActionDefinition)) &&
      (groups === undefined || Array.isArray(groups) && groups.every(this.isTestPlanGroup));
  }

  private isActionDefinition(value: unknown): boolean {
    return this.isRecord(value) && Number.isSafeInteger(value['referenceID']) && this.isRecord(value['details']);
  }

  private isTestPlanGroup(value: unknown): boolean {
    return this.isRecord(value) && ['xCoordinate', 'yCoordinate', 'widthPixels', 'heightPixels']
      .every(key => typeof value[key] === 'number') &&
      (value['actionReferenceIds'] === undefined || Array.isArray(value['actionReferenceIds']) &&
        value['actionReferenceIds'].every(id => Number.isSafeInteger(id)));
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }
}

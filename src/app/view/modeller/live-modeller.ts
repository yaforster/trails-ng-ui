import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, signal, untracked, viewChild } from '@angular/core';
import { ClrAlertModule } from '@clr/angular';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { TestPlanModellerService, type ElementPaletteItem } from '../../features/test-plan-modeller/test-plan-modeller.service';
import { TestPlanModellerSession } from '../../features/test-plan-modeller/test-plan-modeller-session.service';
import { utilityPaletteItems } from '../../features/test-plan-modeller/test-plan-modeller-palette';
import { TestPlanModellerCanvasComponent } from '../../features/test-plan-modeller/test-plan-modeller-canvas.component';
import { TestPlanModellerPaletteSidebarComponent } from '../../features/test-plan-modeller/test-plan-modeller-palette-sidebar.component';
import { CreateTestPlanDialogComponent } from '../../features/test-plan-modeller/create-test-plan-dialog.component';
import { TestPlanDefinitionPreviewDialogComponent } from '../../features/test-plan-modeller/test-plan-definition-preview-dialog.component';
import { WorkspaceContext } from '../../services/workspace-context';
import type { TestPlanDefinition } from '../../generated/hateoas/types.gen';

const defaultPlanLabel = 'Modelled test plan';

@Component({
  selector: 'app-live-modeller',
  imports: [ClrAlertModule, TestPlanModellerCanvasComponent, TestPlanModellerPaletteSidebarComponent,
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
  private readonly context = inject(WorkspaceContext);
  private readonly routeParams = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });
  private readonly queryParams = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  private readonly shell = viewChild.required<ElementRef<HTMLElement>>('modellerShell');
  private loadedKey = '';

  protected readonly graph = inject(TestPlanModellerService);
  protected readonly session = inject(TestPlanModellerSession);
  protected readonly utilityPaletteItems = utilityPaletteItems;
  protected readonly elements = this.session.elements;
  protected readonly testDataSets = this.session.testDataSets;
  protected readonly loading = this.session.loading;
  protected readonly error = this.session.error;
  protected readonly message = this.session.message;
  protected readonly saving = this.session.saving;
  protected readonly saveDialogOpen = signal(false);
  protected readonly saveName = signal('');
  protected readonly previewOpen = signal(false);
  protected readonly previewJson = signal('');
  protected readonly previewError = signal<string | null>(null);
  protected readonly fullscreen = signal(false);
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
      if (key !== this.loadedKey) untracked(() => {
        this.loadedKey = key;
        void this.session.loadWorkspace(applicationId, stageId, planId);
      });
    });
  }

  protected reload(): void {
    const selection = this.context.selection();
    const params = this.routeParams();
    const planId = this.numberParam(this.queryParams().get('planId'));
    const applicationId = this.numberParam(params.get('applicationId')) ?? selection.applicationId;
    const stageId = this.numberParam(params.get('stageId')) ?? selection.stageId;
    this.loadedKey = `${applicationId ?? ''}:${stageId ?? ''}:${planId ?? ''}`;
    void this.session.loadWorkspace(applicationId, stageId, planId);
  }

  protected openSaveDialog(): void {
    if (!this.canSave()) return;
    this.session.clearFeedback();
    this.saveName.set(this.graph.currentPlanLabel() === defaultPlanLabel ? '' : this.graph.currentPlanLabel());
    this.saveDialogOpen.set(true);
  }

  protected async saveTestPlan(): Promise<void> {
    const applicationId = this.context.applicationId();
    const stageId = this.context.stageId();
    const label = this.saveName().trim();
    if (!applicationId || !stageId || !label) return;
    if (await this.session.createTestPlan(applicationId, stageId, label)) this.saveDialogOpen.set(false);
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
      this.session.importDefinitionForCurrentWorkspace(parsed);
      this.previewOpen.set(false);
      this.previewError.set(null);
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

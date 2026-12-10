import { inject, Injectable, signal } from '@angular/core';
import type { Element, TestDataSet, TestPlanDefinition } from '../../generated/hateoas/types.gen';
import { TestPlanModellerWorkspace } from '../../services/test-plan-modeller';
import { TestPlanGraphValidationService } from './test-plan-graph-validation.service';
import { TestPlanModellerFeedbackService } from './test-plan-modeller-feedback.service';
import { TestPlanModellerService } from './test-plan-modeller.service';

@Injectable({ providedIn: 'root' })
export class TestPlanModellerSession {
  private readonly graph = inject(TestPlanModellerService);
  private readonly workspace = inject(TestPlanModellerWorkspace);
  private readonly validation = inject(TestPlanGraphValidationService);
  private readonly feedback = inject(TestPlanModellerFeedbackService);
  private workspaceRequest = 0;
  private pendingSaves = 0;

  readonly elements = signal<Element[]>([]);
  readonly testDataSets = signal<TestDataSet[]>([]);
  readonly testDataError = signal<string | null>(null);
  readonly catalogueError = signal('');
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = this.feedback.error;
  readonly message = this.feedback.message;

  async loadWorkspace(applicationId: number | null, stageId: number | null, planId: number | null): Promise<void> {
    const request = ++this.workspaceRequest;
    this.resetWorkspace();
    if (!applicationId || !stageId) return;

    this.loading.set(true);
    void this.loadOptionalWorkspaceData(request);
    const [elementResult, planResult] = await Promise.allSettled([
      this.workspace.loadElements(applicationId, stageId),
      planId ? this.workspace.loadDefinition(applicationId, stageId, planId) : Promise.resolve(null),
    ] as const);
    if (!this.isCurrentWorkspaceRequest(request)) return;

    const elements = this.acceptElements(elementResult);
    this.acceptPlan(planResult, request, planId, elements);
    this.loading.set(false);
  }

  async createTestPlan(applicationId: number, stageId: number, label: string): Promise<boolean> {
    const normalizedLabel = label.trim();
    if (!applicationId || !stageId || !normalizedLabel || !this.graph.canSaveTestPlanDefinition() || this.saving()) {
      return false;
    }

    const request = this.workspaceRequest;
    this.graph.updatePlanLabel(normalizedLabel);
    this.pendingSaves++;
    this.saving.set(true);
    this.clearFeedback();
    try {
      const savedPlan = await this.workspace.create(applicationId, stageId, this.graph.testPlanDefinition());
      if (this.isCurrentWorkspaceRequest(request)) {
        this.feedback.showMessage(`Test plan “${savedPlan.label ?? normalizedLabel}” was created.`);
      }
      return true;
    } catch (error) {
      if (this.isCurrentWorkspaceRequest(request)) {
        this.feedback.showError(error instanceof Error ? error.message : 'The test plan could not be saved.');
      }
      return false;
    } finally {
      this.pendingSaves--;
      this.saving.set(this.pendingSaves > 0);
    }
  }

  importDefinitionForCurrentWorkspace(definition: TestPlanDefinition): void {
    this.graph.importDefinition(definition, this.elements());
    this.feedback.showMessage('Test plan definition imported.');
  }

  clearFeedback(): void {
    this.feedback.clear();
  }

  private resetWorkspace(): void {
    this.graph.reset();
    this.loading.set(false);
    this.elements.set([]);
    this.testDataSets.set([]);
    this.testDataError.set(null);
    this.catalogueError.set('');
    this.clearFeedback();
  }

  private async loadOptionalWorkspaceData(request: number): Promise<void> {
    const [testDataResult] = await Promise.allSettled([
      this.workspace.loadTestDataSets(),
      this.validation.loadServerLimits(),
    ]);
    if (this.isCurrentWorkspaceRequest(request)) this.acceptTestData(testDataResult);
  }

  private acceptPlan(
    result: PromiseSettledResult<TestPlanDefinition | null>,
    request: number,
    planId: number | null,
    elements: Element[],
  ): void {
    if (!planId || result.status === 'fulfilled' && result.value === null) return;
    if (result.status === 'rejected') {
      this.feedback.showError('The selected test plan could not be loaded.');
      return;
    }
    const definition = result.value;
    if (!this.isCurrentWorkspaceRequest(request) || !definition) return;
    this.graph.importDefinition(definition, elements);
    this.feedback.showMessage(`Viewing “${definition.label ?? `test plan ${planId}`}”. Saving creates a new test plan.`);
  }

  private acceptElements(result: PromiseSettledResult<Element[]>): Element[] {
    if (result.status === 'fulfilled') {
      this.elements.set(result.value);
      return result.value;
    }
    this.catalogueError.set(result.reason instanceof Error ? result.reason.message : 'The catalogue could not be loaded.');
    return [];
  }

  private acceptTestData(result: PromiseSettledResult<TestDataSet[]>): void {
    if (result.status === 'fulfilled') {
      this.testDataSets.set(result.value);
      return;
    }
    this.testDataError.set('Shared test data could not be loaded.');
  }

  private isCurrentWorkspaceRequest(request: number): boolean {
    return request === this.workspaceRequest;
  }
}

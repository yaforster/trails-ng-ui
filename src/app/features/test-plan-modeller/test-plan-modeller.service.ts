import { computed, inject, Injectable, signal } from '@angular/core';
import type { IPoint } from '@foblex/2d';
import type { ActionDetailsType, Element, TestPlanDefinition } from '../../generated/hateoas/types.gen';
import {
  actionTypes, createDefaultActionFormState, elementValueSources, valueComputationTypes,
  viewportDirections, viewportMovements, viewportUnits,
  type ActionFormState, type ElementFlowConnection, type ElementFlowGroup, type ElementFlowNode, type ElementPaletteItem,
} from './test-plan-modeller-graph.models';
import { isCompleteAction } from './test-plan-modeller-action-details.mapper';
import { createTestPlanDefinition, importGraphDefinition } from './test-plan-graph-definition';
import {
  actionCanvasPosition, addNodesToActionGroup, createActionGroup, deleteActionGroup,
  moveActionGroup, removeNodeFromActionGroup, renameActionGroup, resizeActionGroup,
} from './test-plan-graph-groups';
import { TestPlanGraphValidationService } from './test-plan-graph-validation.service';
import { TestPlanModellerQueuedDefinitionStore } from './test-plan-modeller-queued-definition.store';
import { TestPlanModellerFeedbackService } from './test-plan-modeller-feedback.service';

export type { ActionFormState, ElementFlowConnection, ElementFlowGroup, ElementFlowNode, ElementPaletteItem } from './test-plan-modeller-graph.models';

@Injectable({ providedIn: 'root' })
export class TestPlanModellerService {
  private readonly queuedDefinitions = inject(TestPlanModellerQueuedDefinitionStore);
  private readonly validation = inject(TestPlanGraphValidationService);
  private readonly feedback = inject(TestPlanModellerFeedbackService);
  readonly actionTypes = actionTypes;
  readonly valueComputationTypes = valueComputationTypes;
  readonly elementValueSources = elementValueSources;
  readonly viewportMovements = viewportMovements;
  readonly viewportDirections = viewportDirections;
  readonly viewportUnits = viewportUnits;
  readonly nodes = signal<ElementFlowNode[]>([]);
  readonly connections = signal<ElementFlowConnection[]>([]);
  readonly groups = signal<ElementFlowGroup[]>([]);
  private readonly planLabel = signal('Modelled test plan');
  private readonly planTagIds = signal<number[]>([]);
  private canvasGeneration = 0;
  private nextNodeReferenceId = 1;
  private nextConnectionId = 1;
  private nextGroupId = 1;

  readonly currentPlanLabel = computed(() => this.planLabel());
  readonly testPlanDefinition = computed<TestPlanDefinition>(() => createTestPlanDefinition(
    this.planLabel(), this.nodes(), this.connections(), this.groups(), this.planTagIds(),
  ));
  readonly testPlanDefinitionValidationError = computed(() => {
    const nodes = this.nodes();
    if (!nodes.length) return 'Add at least one action before creating a test plan.';
    if (!nodes.every(isCompleteAction)) return 'Every action needs a label and action type before creating a test plan.';
    return this.validation.validationError(this.testPlanDefinition().testSteps ?? []);
  });
  readonly canSaveTestPlanDefinition = computed(() => this.testPlanDefinitionValidationError() === null);

  clearFeedback(): void {
    this.feedback.clear();
  }

  reset(): void {
    this.canvasGeneration++;
    this.nodes.set([]); this.connections.set([]); this.groups.set([]);
    this.planLabel.set('Modelled test plan');
    this.planTagIds.set([]);
    this.nextNodeReferenceId = 1; this.nextConnectionId = 1; this.nextGroupId = 1;
  }

  queueDefinition(definition: TestPlanDefinition): void { this.queuedDefinitions.queue(definition); }

  importQueuedDefinition(elements: Element[]): boolean {
    const definition = this.queuedDefinitions.take();
    if (!definition) return false;
    this.importDefinition(definition, elements);
    return true;
  }

  importDefinition(definition: TestPlanDefinition, elements: Element[]): void {
    const graph = importGraphDefinition(definition, elements, `canvas-${++this.canvasGeneration}`);
    this.planLabel.set(graph.label);
    this.planTagIds.set([...(definition.tagIds ?? [])]);
    this.nodes.set(graph.nodes);
    this.connections.set(graph.connections);
    this.groups.set(graph.groups);
    this.nextNodeReferenceId = Math.max(0, ...graph.nodes.map(node => node.referenceId)) + 1;
    this.nextConnectionId = graph.connections.length + 1;
    this.nextGroupId = graph.groups.length + 1;
  }

  applyAutomaticLayout(nodePositions: ReadonlyMap<string, IPoint>, groups: ElementFlowGroup[]): void {
    this.nodes.update(nodes => nodes.map(node => ({
      ...node,
      position: nodePositions.get(node.id) ?? node.position,
    })));
    this.groups.set(groups);
    this.showMessage('Automatic layout applied.');
  }

  reportAutomaticLayoutFailure(): void {
    this.showError('Automatic layout could not be calculated.');
  }

  addGroup(position: IPoint, size: { width: number; height: number }, nodeIds: string[]): void {
    const state = createActionGroup(this.groupState(), `group-${this.nextGroupId++}`, position, size, nodeIds);
    this.nodes.set(state.nodes); this.groups.set(state.groups);
  }

  addNodesToGroup(groupId: string, nodeIds: string[]): void {
    this.nodes.set(addNodesToActionGroup(this.groupState(), groupId, nodeIds));
  }

  moveGroup(groupId: string, position: IPoint): void { this.groups.set(moveActionGroup(this.groups(), groupId, position)); }
  updateGroupLabel(groupId: string, label: string): void { this.groups.set(renameActionGroup(this.groups(), groupId, label)); }
  updateGroupRect(groupId: string, rect: { x: number; y: number; width: number; height: number }): void {
    this.groups.set(resizeActionGroup(this.groups(), groupId, rect));
  }
  ungroupNode(nodeId: string): void { this.nodes.set(removeNodeFromActionGroup(this.nodes(), this.groups(), nodeId)); }
  deleteGroup(groupId: string): void {
    const state = deleteActionGroup(this.groupState(), groupId);
    this.nodes.set(state.nodes); this.groups.set(state.groups);
  }

  addNode(item: ElementPaletteItem, position: IPoint): void {
    const referenceId = this.nextNodeReferenceId++;
    this.nodes.update(nodes => [...nodes, {
      ...item, id: `canvas-${this.canvasGeneration}-action-${referenceId}`, label: '', elementLabel: item.label,
      referenceId, position, parentGroupId: null,
      action: { ...createDefaultActionFormState(), detailsType: item.defaultActionType ?? null },
    }]);
  }

  moveNode(nodeId: string, position: IPoint): void {
    this.nodes.update(nodes => nodes.map(node => node.id === nodeId ? { ...node, position } : node));
  }
  nodeCanvasPosition(nodeId: string): IPoint | null {
    const node = this.nodes().find(candidate => candidate.id === nodeId);
    return node ? actionCanvasPosition(node, this.groups()) : null;
  }
  updateNodeLabel(nodeId: string, label: string): void {
    this.nodes.update(nodes => nodes.map(node => node.id === nodeId ? { ...node, label } : node));
  }
  updatePlanLabel(label: string): void { this.planLabel.set(label); }
  deleteNode(nodeId: string): void {
    this.nodes.update(nodes => nodes.filter(node => node.id !== nodeId));
    this.connections.update(edges => edges.filter(edge => edge.sourceNodeId !== nodeId && edge.targetNodeId !== nodeId));
  }
  deleteConnection(connectionId: string): void {
    this.connections.update(edges => edges.filter(edge => edge.id !== connectionId));
  }

  connect(sourceConnectorId: string, targetConnectorId: string): void {
    if (!sourceConnectorId.endsWith(':right:out') || !targetConnectorId.endsWith(':left:in')) return;
    const sourceNodeId = this.getNodeIdFromConnector(sourceConnectorId);
    const targetNodeId = this.getNodeIdFromConnector(targetConnectorId);
    const nodeIds = new Set(this.nodes().map(node => node.id));
    if (!sourceNodeId || !targetNodeId || !nodeIds.has(sourceNodeId) || !nodeIds.has(targetNodeId) ||
        sourceNodeId === targetNodeId || this.hasConnection(sourceNodeId, targetNodeId)) return;
    this.connections.update(edges => [...edges, {
      id: `connection-${this.canvasGeneration}-${this.nextConnectionId++}`, sourceNodeId, targetNodeId, sourceConnectorId, targetConnectorId,
    }]);
  }

  updateActionType(nodeId: string, detailsType: ActionDetailsType | null): void {
    this.updateNodeAction(nodeId, { ...createDefaultActionFormState(), detailsType });
  }
  updateActionField<K extends keyof ActionFormState>(nodeId: string, field: K, value: ActionFormState[K]): void {
    const node = this.nodes().find(candidate => candidate.id === nodeId);
    if (node) this.updateNodeAction(nodeId, { ...node.action, [field]: value });
  }
  updateActionFields(nodeId: string, fields: Partial<ActionFormState>): void {
    const node = this.nodes().find(candidate => candidate.id === nodeId);
    if (node) this.updateNodeAction(nodeId, { ...node.action, ...fields });
  }
  nodeAction(nodeId: string): ActionFormState | null {
    return this.nodes().find(candidate => candidate.id === nodeId)?.action ?? null;
  }

  needsValueComputation(type: ActionDetailsType | null): boolean {
    return this.hasType(type, ['TYPING','SWITCH_WEBSITE','SELECTION','TEXT_CHECK','ELEMENT_VALUE_CHECK','LOCAL_STORAGE_SEARCH','SESSION_STORAGE_SEARCH','COOKIE_SEARCH']);
  }
  needsElement(type: ActionDetailsType | null): boolean {
    return this.hasType(type, ['CHECK_EXISTENCE','CLICK','TYPING','SELECTION','TEXT_CHECK','ELEMENT_VALUE_CHECK']);
  }
  needsStorageKey(type: ActionDetailsType | null): boolean { return this.hasType(type, ['LOCAL_STORAGE_SEARCH','SESSION_STORAGE_SEARCH']); }
  needsCookieName(type: ActionDetailsType | null): boolean { return type === 'COOKIE_SEARCH'; }
  needsElementValueTarget(type: ActionDetailsType | null): boolean { return type === 'ELEMENT_VALUE_CHECK'; }
  needsDownloadedFileName(type: ActionDetailsType | null): boolean { return type === 'DOWNLOADED_FILE_CHECK'; }
  needsDownloadedDocumentText(type: ActionDetailsType | null): boolean { return type === 'DOWNLOADED_DOCUMENT_TEXT_CHECK'; }
  needsViewportMove(type: ActionDetailsType | null): boolean { return type === 'VIEWPORT_MOVE'; }
  needsCoordinateClick(type: ActionDetailsType | null): boolean { return type === 'COORDINATE_CLICK'; }
  needsViewportResize(type: ActionDetailsType | null): boolean { return type === 'RESIZE_VIEWPORT'; }

  private groupState() { return { nodes: this.nodes(), groups: this.groups() }; }
  private hasConnection(source: string, target: string): boolean {
    return this.connections().some(edge => edge.sourceNodeId === source && edge.targetNodeId === target);
  }
  private hasType(type: ActionDetailsType | null, validTypes: readonly ActionDetailsType[]): boolean {
    return type !== null && validTypes.includes(type);
  }
  private updateNodeAction(nodeId: string, action: ActionFormState): void {
    this.nodes.update(nodes => nodes.map(node => node.id === nodeId ? { ...node, action } : node));
  }
  private getNodeIdFromConnector(connectorId: string): string | null {
    const suffix = connectorId.indexOf(':');
    return suffix > 0 ? connectorId.slice(0, suffix) : null;
  }

  private showMessage(message: string): void {
    this.feedback.showMessage(message);
  }

  private showError(message: string): void {
    this.feedback.showError(message);
  }

}

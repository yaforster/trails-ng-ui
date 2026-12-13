import type { ActionDefinition, Element, TestPlanDefinition } from '../../generated/hateoas/types.gen';
import type { ElementFlowConnection, ElementFlowGroup, ElementFlowNode } from './test-plan-modeller-graph.models';
import { getActionDetailsType, getDetailsElementId, getReferenceList, isCompleteAction, normalizeActionDetails, toActionDetails, toActionFormState } from './test-plan-modeller-action-details.mapper';

export interface ImportedGraph {
  label: string;
  nodes: ElementFlowNode[];
  connections: ElementFlowConnection[];
  groups: ElementFlowGroup[];
}

export function importGraphDefinition(
  definition: TestPlanDefinition,
  elements: Element[],
  canvasId = 'canvas-loaded',
): ImportedGraph {
  const steps = definition.testSteps ?? [];
  const elementsById = new Map(elements.filter(element => element.id !== undefined)
    .map(element => [element.id as number, element]));
  const referenceIds = assignReferenceIds(steps);
  let nodes = steps.map((step, index) => toFlowNode(step, referenceIds[index], index, elementsById, canvasId));
  const nodeByReference = new Map(nodes.map(node => [node.referenceId, node.id]));
  const connections = steps.flatMap((step, index) => {
    const sourceNodeId = nodeByReference.get(referenceIds[index]);
    if (!sourceNodeId) return [];
    return getReferenceList(step.nextActions).flatMap(referenceId => {
      const targetNodeId = nodeByReference.get(referenceId);
      return !targetNodeId || sourceNodeId === targetNodeId ? [] : [{
        id: `connection-${canvasId}-${sourceNodeId}-${targetNodeId}`,
        sourceNodeId,
        targetNodeId,
        sourceConnectorId: `${sourceNodeId}:right:out`,
        targetConnectorId: `${targetNodeId}:left:in`,
      }];
    });
  });
  const groups = (definition.groups ?? []).map((group, index) => ({
    id: `${canvasId}-group-${index + 1}`,
    label: group.label ?? 'Action group',
    position: { x: group.xCoordinate, y: group.yCoordinate },
    size: { width: group.widthPixels, height: group.heightPixels },
  }));
  const parentByReference = new Map<number, string>();
  groups.forEach((group, index) => (definition.groups?.[index]?.actionReferenceIds ?? []).forEach(referenceId => {
    if (nodes.some(node => node.referenceId === referenceId)) parentByReference.set(referenceId, group.id);
  }));
  nodes = nodes.map(node => ({ ...node, parentGroupId: parentByReference.get(node.referenceId) ?? null }));
  return { label: definition.label ?? 'Modelled test plan', nodes, connections, groups };
}

export function createTestPlanDefinition(
  label: string,
  nodes: readonly ElementFlowNode[],
  connections: readonly ElementFlowConnection[],
  groups: readonly ElementFlowGroup[],
  tagIds: readonly number[] = [],
): TestPlanDefinition {
  return {
    label,
    testSteps: nodes.filter(isCompleteAction).map(node => toActionDefinition(node, nodes, connections)),
    groups: groups.map(group => ({
      label: group.label.trim(),
      xCoordinate: group.position.x,
      yCoordinate: group.position.y,
      widthPixels: group.size.width,
      heightPixels: group.size.height,
      actionReferenceIds: nodes.filter(node => node.parentGroupId === group.id).map(node => node.referenceId),
    })),
    tagIds: [...tagIds],
  };
}

function assignReferenceIds(steps: readonly ActionDefinition[]): number[] {
  const used = new Set(steps.map(step => step.referenceID).filter((id): id is number => Number.isSafeInteger(id)));
  let nextId = 1;
  return steps.map(step => {
    if (Number.isSafeInteger(step.referenceID)) return step.referenceID;
    while (used.has(nextId)) nextId++;
    used.add(nextId);
    return nextId++;
  });
}

function toFlowNode(
  step: ActionDefinition,
  referenceId: number,
  index: number,
  elementsById: Map<number, Element>,
  canvasId: string,
): ElementFlowNode {
  const details = normalizeActionDetails(step.details);
  const elementId = getDetailsElementId(details);
  const element = elementId === null ? undefined : elementsById.get(elementId);
  const action = toActionFormState(details);
  return {
    elementId,
    id: `${canvasId}-action-${referenceId}`,
    referenceId,
    label: step.label ?? '',
    elementLabel: element?.label ?? 'Unknown element',
    locatorString: element?.locatorString ?? '',
    locatorType: element?.locatorType ?? '-',
    type: element?.type ?? '-',
    position: { x: step.position?.xCoordinate ?? 120 + index * 340, y: step.position?.yCoordinate ?? 120 },
    parentGroupId: null,
    action: action.detailsType === null ? { ...action, detailsType: getActionDetailsType(details) } : action,
  };
}

function toActionDefinition(node: ElementFlowNode, nodes: readonly ElementFlowNode[], connections: readonly ElementFlowConnection[]): ActionDefinition {
  const nextActions = connections.filter(connection => connection.sourceNodeId === node.id)
    .map(connection => nodes.find(candidate => candidate.id === connection.targetNodeId)?.referenceId)
    .filter((referenceId): referenceId is number => referenceId !== undefined);
  return {
    label: node.label.trim(),
    referenceID: node.referenceId,
    nextActions,
    position: { xCoordinate: node.position.x, yCoordinate: node.position.y },
    details: toActionDetails(node),
  };
}

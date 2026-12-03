import type { IPoint } from '@foblex/2d';
import type { ElementFlowGroup, ElementFlowNode } from './test-plan-modeller-graph.models';

export interface GroupState { nodes: ElementFlowNode[]; groups: ElementFlowGroup[] }

export function createActionGroup(state: GroupState, id: string, position: IPoint, size: { width: number; height: number }, nodeIds: readonly string[]): GroupState {
  const selectedIds = new Set(nodeIds);
  const selected = state.nodes.filter(node => selectedIds.has(node.id));
  if (!selected.length) return state;
  const group: ElementFlowGroup = { id, label: 'Action group', position, size };
  return {
    groups: [...state.groups, group],
    nodes: state.nodes.map(node => selectedIds.has(node.id) ? moveNodeIntoGroup(node, id, position, state.groups) : node),
  };
}

export function addNodesToActionGroup(state: GroupState, groupId: string, nodeIds: readonly string[]): ElementFlowNode[] {
  const group = state.groups.find(candidate => candidate.id === groupId);
  if (!group) return state.nodes;
  const joining = new Set(state.nodes.filter(node => nodeIds.includes(node.id) && node.parentGroupId !== groupId).map(node => node.id));
  return state.nodes.map(node => joining.has(node.id) ? moveNodeIntoGroup(node, groupId, group.position, state.groups) : node);
}

export function moveActionGroup(groups: readonly ElementFlowGroup[], groupId: string, position: IPoint): ElementFlowGroup[] {
  return groups.map(group => group.id === groupId ? { ...group, position } : group);
}

export function renameActionGroup(groups: readonly ElementFlowGroup[], groupId: string, label: string): ElementFlowGroup[] {
  return groups.map(group => group.id === groupId ? { ...group, label } : group);
}

export function resizeActionGroup(groups: readonly ElementFlowGroup[], groupId: string, rect: { x: number; y: number; width: number; height: number }): ElementFlowGroup[] {
  return groups.map(group => group.id === groupId ? {
    ...group, position: { x: rect.x, y: rect.y }, size: { width: rect.width, height: rect.height },
  } : group);
}

export function removeNodeFromActionGroup(nodes: readonly ElementFlowNode[], groups: readonly ElementFlowGroup[], nodeId: string): ElementFlowNode[] {
  const node = nodes.find(candidate => candidate.id === nodeId);
  const group = groups.find(candidate => candidate.id === node?.parentGroupId);
  if (!node || !group) return [...nodes];
  return nodes.map(candidate => candidate.id === nodeId ? {
    ...candidate,
    parentGroupId: null,
    position: { x: candidate.position.x + group.position.x, y: candidate.position.y + group.position.y },
  } : candidate);
}

export function deleteActionGroup(state: GroupState, groupId: string): GroupState {
  const group = state.groups.find(candidate => candidate.id === groupId);
  if (!group) return state;
  const nodes = state.nodes.map(node => node.parentGroupId === groupId ? {
    ...node,
    parentGroupId: null,
    position: { x: node.position.x + group.position.x, y: node.position.y + group.position.y },
  } : node);
  return { nodes, groups: state.groups.filter(candidate => candidate.id !== groupId) };
}

export function actionCanvasPosition(node: ElementFlowNode, groups: readonly ElementFlowGroup[]): IPoint {
  const parent = groups.find(group => group.id === node.parentGroupId);
  return parent ? { x: node.position.x + parent.position.x, y: node.position.y + parent.position.y } : node.position;
}

function moveNodeIntoGroup(node: ElementFlowNode, groupId: string, groupPosition: IPoint, groups: readonly ElementFlowGroup[]): ElementFlowNode {
  const position = actionCanvasPosition(node, groups);
  return {
    ...node,
    parentGroupId: groupId,
    position: { x: position.x - groupPosition.x, y: position.y - groupPosition.y },
  };
}

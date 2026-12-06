import { inject, Injectable } from '@angular/core';
import type { IPoint, ISize } from '@foblex/2d';
import { EFLayoutDirection } from '@foblex/flow';
import { DagreLayoutEngine, EDagreLayoutAlgorithm } from '@foblex/flow-dagre-layout';
import type { ElementFlowConnection, ElementFlowGroup, ElementFlowNode } from './test-plan-modeller-graph.models';

const layoutOptions = {
  direction: EFLayoutDirection.LEFT_RIGHT,
  algorithm: EDagreLayoutAlgorithm.NETWORK_SIMPLEX,
  nodeGap: 40,
  layerGap: 108,
  defaultNodeSize: { width: 288, height: 128 },
};
const groupPadding = { left: 32, top: 56, right: 32, bottom: 32 };

interface GroupLayout {
  group: ElementFlowGroup;
  size: ISize;
  nodePositions: Map<string, IPoint>;
}

export interface ModellerLayout {
  nodePositions: Map<string, IPoint>;
  groups: ElementFlowGroup[];
}

@Injectable()
export class TestPlanModellerLayoutService {
  private readonly dagre = inject(DagreLayoutEngine);

  async arrange(
    nodes: readonly ElementFlowNode[],
    connections: readonly ElementFlowConnection[],
    groups: readonly ElementFlowGroup[],
    measuredSizes: ReadonlyMap<string, ISize>,
  ): Promise<ModellerLayout> {
    const groupLayouts = await this.layoutGroups(nodes, connections, groups, measuredSizes);
    const unitPositions = await this.layoutUnits(nodes, connections, groupLayouts, measuredSizes);

    return this.placeNodes(nodes, groupLayouts, unitPositions);
  }

  private async layoutGroups(
    nodes: readonly ElementFlowNode[],
    connections: readonly ElementFlowConnection[],
    groups: readonly ElementFlowGroup[],
    measuredSizes: ReadonlyMap<string, ISize>,
  ): Promise<GroupLayout[]> {
    return Promise.all(groups.map(async group => {
      const members = nodes.filter(node => node.parentGroupId === group.id);
      if (members.length === 0) {
        return { group, size: group.size, nodePositions: new Map<string, IPoint>() };
      }

      const memberIds = new Set(members.map(node => node.id));
      const internalConnections = connections
        .filter(edge => memberIds.has(edge.sourceNodeId) && memberIds.has(edge.targetNodeId))
        .map(edge => ({ source: edge.sourceNodeId, target: edge.targetNodeId }));
      const positions = await this.dagre.calculate(
        members.map(node => ({ id: node.id, size: measuredSizes.get(node.id) ?? layoutOptions.defaultNodeSize })),
        internalConnections,
        layoutOptions,
      );
      return this.fitGroupToMembers(group, members, positions.nodes, measuredSizes);
    }));
  }

  private fitGroupToMembers(
    group: ElementFlowGroup,
    members: readonly ElementFlowNode[],
    positions: readonly { id: string; position: IPoint }[],
    measuredSizes: ReadonlyMap<string, ISize>,
  ): GroupLayout {
    const positionByNode = new Map(positions.map(result => [result.id, result.position]));
    const memberBounds = members.map(node => {
      const position = positionByNode.get(node.id) ?? node.position;
      const size = measuredSizes.get(node.id) ?? layoutOptions.defaultNodeSize;
      return { node, position, size };
    });
    const left = Math.min(...memberBounds.map(member => member.position.x));
    const top = Math.min(...memberBounds.map(member => member.position.y));
    const right = Math.max(...memberBounds.map(member => member.position.x + member.size.width));
    const bottom = Math.max(...memberBounds.map(member => member.position.y + member.size.height));
    const nodePositions = new Map(memberBounds.map(member => [member.node.id, {
      x: member.position.x - left + groupPadding.left,
      y: member.position.y - top + groupPadding.top,
    }]));

    return {
      group,
      nodePositions,
      size: {
        width: right - left + groupPadding.left + groupPadding.right,
        height: bottom - top + groupPadding.top + groupPadding.bottom,
      },
    };
  }

  private async layoutUnits(
    nodes: readonly ElementFlowNode[],
    connections: readonly ElementFlowConnection[],
    groups: readonly GroupLayout[],
    measuredSizes: ReadonlyMap<string, ISize>,
  ): Promise<Map<string, IPoint>> {
    const groupById = new Map(groups.map(layout => [layout.group.id, layout]));
    const unitId = (node: ElementFlowNode): string =>
      node.parentGroupId && groupById.has(node.parentGroupId) ? node.parentGroupId : node.id;
    const groupUnits = groups.map(layout => ({ id: layout.group.id, size: layout.size }));
    const standaloneUnits = nodes.filter(node => unitId(node) === node.id)
      .map(node => ({ id: node.id, size: measuredSizes.get(node.id) ?? layoutOptions.defaultNodeSize }));
    const units = [...groupUnits, ...standaloneUnits];
    const unitIds = new Set(units.map(unit => unit.id));
    const unitByNodeId = new Map(nodes.map(node => [node.id, unitId(node)]));
    const unitConnections = new Map<string, { source: string; target: string }>();

    for (const edge of connections) {
      const sourceUnit = unitByNodeId.get(edge.sourceNodeId);
      const targetUnit = unitByNodeId.get(edge.targetNodeId);
      if (sourceUnit && targetUnit && sourceUnit !== targetUnit && unitIds.has(sourceUnit) && unitIds.has(targetUnit)) {
        unitConnections.set(`${sourceUnit}->${targetUnit}`, { source: sourceUnit, target: targetUnit });
      }
    }

    const result = await this.dagre.calculate(units, [...unitConnections.values()], layoutOptions);
    return new Map(result.nodes.map(node => [node.id, node.position]));
  }

  private placeNodes(
    nodes: readonly ElementFlowNode[],
    groupLayouts: readonly GroupLayout[],
    unitPositions: ReadonlyMap<string, IPoint>,
  ): ModellerLayout {
    const groupById = new Map(groupLayouts.map(layout => [layout.group.id, layout]));
    const nodePositions = new Map(nodes.map(node => {
      const group = node.parentGroupId ? groupById.get(node.parentGroupId) : undefined;
      const position = group?.nodePositions.get(node.id) ?? unitPositions.get(node.id) ?? node.position;
      return [node.id, position];
    }));
    const nextGroups = groupLayouts.map(layout => ({
      ...layout.group,
      position: unitPositions.get(layout.group.id) ?? layout.group.position,
      size: layout.size,
    }));

    return { nodePositions, groups: nextGroups };
  }
}

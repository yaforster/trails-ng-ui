import { ElementRef, inject, Injectable } from '@angular/core';
import { TestPlanModellerService } from './test-plan-modeller.service';

interface DraggedGroupMember {
  nodeId: string;
  groupId: string;
  groupRect: { left: number; top: number; right: number; bottom: number };
}

@Injectable()
export class TestPlanModellerGroupInteractions {
  private readonly graph = inject(TestPlanModellerService);
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private groupSelectionDrag = false;
  private memberDragStart: DraggedGroupMember | null = null;

  beginDrag(event: PointerEvent): void {
    this.groupSelectionDrag = event.shiftKey;
    this.memberDragStart = null;
    if (event.shiftKey) return;

    const nodeElement = (event.target as HTMLElement).closest<HTMLElement>('[data-node-id]');
    const node = this.graph.nodes().find(candidate => candidate.id === nodeElement?.dataset['nodeId']);
    const group = this.graph.groups().find(candidate => candidate.id === node?.parentGroupId);
    if (node && group) this.memberDragStart = this.draggedMember(node.id, group.id, group.position, group.size);
  }

  finishDrag(selectedNodeIds: string[]): void {
    if (!this.groupSelectionDrag) {
      this.ungroupMemberDraggedOutside();
      return;
    }
    this.groupSelectionDrag = false;
    this.createGroupFromNodes(selectedNodeIds);
  }

  addNodesToGroup(groupId: string, nodeIds: string[]): void {
    this.graph.addNodesToGroup(groupId, nodeIds);
  }

  updateGroupLabel(groupId: string, event: Event): void {
    const input = event.target as HTMLInputElement;
    this.graph.updateGroupLabel(groupId, input.value);
  }

  resizeGroup(groupId: string, rect: { x: number; y: number; width: number; height: number }): void {
    this.graph.updateGroupRect(groupId, rect);
  }

  private ungroupMemberDraggedOutside(): void {
    const dragStart = this.memberDragStart;
    this.memberDragStart = null;
    if (!dragStart) return;

    const node = this.graph.nodes().find(candidate => candidate.id === dragStart.nodeId);
    const group = this.graph.groups().find(candidate => candidate.id === node?.parentGroupId);
    if (!node || !group || group.id !== dragStart.groupId) return;

    const nodeElement = this.elementRef.nativeElement.querySelector<HTMLElement>(
      `[data-node-id="${node.id}"]`,
    );
    if (!nodeElement) return;

    const center = this.groupMemberCenter(node.position, group.position, nodeElement);
    if (this.isOutsideGroup(center, dragStart.groupRect)) this.graph.ungroupNode(node.id);
  }

  private createGroupFromNodes(nodeIds: string[]): void {
    if (nodeIds.length === 0) return;

    const bounds = this.selectedNodeBounds(nodeIds);
    if (bounds.length === 0) return;

    const padding = { horizontal: 32, bottom: 32, header: 56 };
    const left = Math.min(...bounds.map(bound => bound.left)) - padding.horizontal;
    const top = Math.min(...bounds.map(bound => bound.top)) - padding.header;
    const right = Math.max(...bounds.map(bound => bound.right)) + padding.horizontal;
    const bottom = Math.max(...bounds.map(bound => bound.bottom)) + padding.bottom;
    this.graph.addGroup({ x: left, y: top }, { width: right - left, height: bottom - top }, nodeIds);
  }

  private selectedNodeBounds(nodeIds: string[]): Array<{ left: number; top: number; right: number; bottom: number }> {
    return this.graph.nodes().filter(node => nodeIds.includes(node.id)).flatMap(node => {
      const element = this.nodeElement(node.id);
      const position = this.graph.nodeCanvasPosition(node.id);
      if (!element || !position) return [];
      return [{
        left: position.x,
        top: position.y,
        right: position.x + element.offsetWidth,
        bottom: position.y + element.offsetHeight,
      }];
    });
  }

  private nodeElement(id: string): HTMLElement | null {
    return this.elementRef.nativeElement.querySelector<HTMLElement>(`[data-node-id="${id}"]`);
  }

  private draggedMember(
    nodeId: string,
    groupId: string,
    position: { x: number; y: number },
    size: { width: number; height: number },
  ): DraggedGroupMember {
    return {
      nodeId,
      groupId,
      groupRect: {
        left: position.x,
        top: position.y,
        right: position.x + size.width,
        bottom: position.y + size.height,
      },
    };
  }

  private groupMemberCenter(
    nodePosition: { x: number; y: number },
    groupPosition: { x: number; y: number },
    element: HTMLElement,
  ): { x: number; y: number } {
    return {
      x: groupPosition.x + nodePosition.x + element.offsetWidth / 2,
      y: groupPosition.y + nodePosition.y + element.offsetHeight / 2,
    };
  }

  private isOutsideGroup(
    center: { x: number; y: number },
    bounds: DraggedGroupMember['groupRect'],
  ): boolean {
    return center.x < bounds.left || center.x > bounds.right || center.y < bounds.top || center.y > bounds.bottom;
  }
}

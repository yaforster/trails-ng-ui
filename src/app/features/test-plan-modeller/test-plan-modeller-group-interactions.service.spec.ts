import { ElementRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { TestPlanModellerService } from './test-plan-modeller.service';
import { TestPlanModellerGroupInteractions } from './test-plan-modeller-group-interactions.service';

it('creates a group around selected nodes using Clarity-space padding', () => {
  const graph = {
    nodes: vi.fn().mockReturnValue([{ id: 'first' }, { id: 'second' }]),
    groups: vi.fn().mockReturnValue([]),
    nodeCanvasPosition: vi.fn(),
    addGroup: vi.fn(), addNodesToGroup: vi.fn(), updateGroupLabel: vi.fn(), updateGroupRect: vi.fn(),
    ungroupNode: vi.fn(),
  };
  const root = document.createElement('div');
  TestBed.configureTestingModule({ providers: [
    { provide: TestPlanModellerService, useValue: graph },
    TestPlanModellerGroupInteractions,
    { provide: ElementRef, useValue: { nativeElement: root } },
  ] });
  const firstElement = document.createElement('div');
  firstElement.dataset['nodeId'] = 'first';
  // JSDOM does not calculate layout, so define the node dimensions used by group padding.
  Object.defineProperties(firstElement, { offsetWidth: { value: 100 }, offsetHeight: { value: 40 } });
  root.appendChild(firstElement);
  const secondElement = document.createElement('div');
  secondElement.dataset['nodeId'] = 'second';
  // These explicit dimensions stand in for the browser's layout measurement.
  Object.defineProperties(secondElement, { offsetWidth: { value: 50 }, offsetHeight: { value: 40 } });
  root.appendChild(secondElement);
  graph.nodes.mockReturnValue([{ id: 'first' }, { id: 'second' }]);
  const nodePositions = {
    first: { x: 100, y: 100 },
    second: { x: 250, y: 160 },
  };
  graph.nodeCanvasPosition.mockImplementation((id: string) => nodePositions[id as keyof typeof nodePositions] ?? null);
  const interactions = TestBed.inject(TestPlanModellerGroupInteractions);

  interactions.beginDrag({ shiftKey: true } as PointerEvent);
  interactions.finishDrag(['first', 'second']);

  expect(graph.addGroup.mock.calls[0]).toEqual([
    { x: 68, y: 44 }, { width: 264, height: 188 }, ['first', 'second'],
  ]);
});

it('ungroups a member when its center is dragged beyond the original group bounds', () => {
  const graph = {
    nodes: vi.fn(),
    groups: vi.fn().mockReturnValue([{ id: 'group', position: { x: 0, y: 0 }, size: { width: 100, height: 100 } }]),
    nodeCanvasPosition: vi.fn().mockReturnValue(null),
    addGroup: vi.fn(), addNodesToGroup: vi.fn(), updateGroupLabel: vi.fn(), updateGroupRect: vi.fn(),
    ungroupNode: vi.fn(),
  };
  const root = document.createElement('div');
  TestBed.configureTestingModule({ providers: [
    { provide: TestPlanModellerService, useValue: graph },
    TestPlanModellerGroupInteractions,
    { provide: ElementRef, useValue: { nativeElement: root } },
  ] });
  const nodeElement = document.createElement('div');
  nodeElement.dataset['nodeId'] = 'member';
  // The interaction checks the node center, which requires non-zero layout dimensions.
  Object.defineProperties(nodeElement, { offsetWidth: { value: 30 }, offsetHeight: { value: 20 } });
  root.appendChild(nodeElement);
  const node = { id: 'member', parentGroupId: 'group', position: { x: 120, y: 5 } };
  graph.nodes.mockReturnValue([node]);
  const interactions = TestBed.inject(TestPlanModellerGroupInteractions);

  interactions.beginDrag({ shiftKey: false, target: nodeElement } as unknown as PointerEvent);
  interactions.finishDrag([]);

  expect(graph.ungroupNode).toHaveBeenCalledWith('member');
});

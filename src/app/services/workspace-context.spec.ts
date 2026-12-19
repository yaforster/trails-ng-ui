import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import { WorkspaceContext } from './workspace-context';

it('publishes the selected application and stage as one context value — selection result equals application id 7, stage id 12', () => {
  TestBed.configureTestingModule({});
  const context = TestBed.inject(WorkspaceContext);

  context.select(7, 12);

  expect(context.selection()).toEqual({ applicationId: 7, stageId: 12 });
});

it('publishes the selected application and stage as one context value — application id result equals 7', () => {
  TestBed.configureTestingModule({});
  const context = TestBed.inject(WorkspaceContext);

  context.select(7, 12);

  expect(context.applicationId()).toEqual(7);
});

it('publishes the selected application and stage as one context value — stage id result equals 12', () => {
  TestBed.configureTestingModule({});
  const context = TestBed.inject(WorkspaceContext);

  context.select(7, 12);

  expect(context.stageId()).toEqual(12);
});

it('clears the stage when the selected application changes', () => {
  TestBed.configureTestingModule({});
  const context = TestBed.inject(WorkspaceContext);
  context.select(7, 12);

  context.select(9, null);

  expect(context.selection()).toEqual({ applicationId: 9, stageId: null });
});

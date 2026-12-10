import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import { WorkspaceContext } from './workspace-context';

it('publishes the selected application and stage as one context value', () => {
  TestBed.configureTestingModule({});
  const context = TestBed.inject(WorkspaceContext);

  context.select(7, 12);

  expect({ selection: context.selection(), applicationId: context.applicationId(), stageId: context.stageId() })
    .toEqual({ selection: { applicationId: 7, stageId: 12 }, applicationId: 7, stageId: 12 });
});

it('clears the stage when the selected application changes', () => {
  TestBed.configureTestingModule({});
  const context = TestBed.inject(WorkspaceContext);
  context.select(7, 12);

  context.select(9, null);

  expect(context.selection()).toEqual({ applicationId: 9, stageId: null });
});

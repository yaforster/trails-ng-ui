import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { CatalogueActions } from '../../services/catalogue-actions';
import { CatalogueWorkspace } from '../../services/catalogue-workspace';
import { CatalogueActionDialog } from './catalogue-action-dialog';

it('offers other active stages and sends no mutation when cancelled', async () => {
  const execute = vi.fn();
  const stageOptions = vi.fn().mockResolvedValue([
    {id: 1, retired: false}, {id: 2, retired: false}, {id: 3}, {id: 4, retired: true},
  ]);
  TestBed.configureTestingModule({providers: [
    {provide: CatalogueActions, useValue: {execute, prepare: async (row: unknown) => row}},
    {provide: CatalogueWorkspace, useValue: {stageOptions}},
  ]});
  // The dialog uses Angular inject() in its constructor, so instantiate it in Angular's injection context.
  const component = TestBed.runInInjectionContext(() => new CatalogueActionDialog());
  await component.open({id: 3}, 'transport', 1, 1);
  const activeStageChoices = component.stages();
  component.close();
  expect({ activeStageChoices, targetAfterCancel: component.target(), executionCount: execute.mock.calls.length })
    .toEqual({ activeStageChoices: [{id: 2, retired: false}, {id: 3}],
      targetAfterCancel: null, executionCount: 0 });
});

it('retains the selected record and target after server rejection', async () => {
  const execute = vi.fn().mockRejectedValue(new Error('Denied'));
  const stageOptions = vi.fn().mockResolvedValue([
    {id: 1, retired: false}, {id: 2, retired: false}, {id: 3}, {id: 4, retired: true},
  ]);
  TestBed.configureTestingModule({providers: [
    {provide: CatalogueActions, useValue: {execute, prepare: async (row: unknown) => row}},
    {provide: CatalogueWorkspace, useValue: {stageOptions}},
  ]});
  // The dialog uses Angular inject() in its constructor, so instantiate it in Angular's injection context.
  const component = TestBed.runInInjectionContext(() => new CatalogueActionDialog());
  await component.open({id: 3}, 'transport', 1, 1);
  component.stage.set(2);
  await component.confirm();
  expect({ targetId: component.target()?.id, stageId: component.stage(), error: component.error(), busy: component.busy() })
    .toMatchObject({ targetId: 3, stageId: 2, error: expect.stringContaining('could not be completed'), busy: false });
});

it('ignores a stage request that finishes after the dialog is cancelled', async () => {
  let resolve!: (value: {id: number}[]) => void;
  const stageOptions = vi.fn().mockReturnValue(new Promise<{id: number}[]>(done => {resolve = done;}));
  const execute = vi.fn();
  TestBed.configureTestingModule({providers: [
    {provide: CatalogueActions, useValue: {execute, prepare: async (row: unknown) => row}},
    {provide: CatalogueWorkspace, useValue: {stageOptions}},
  ]});
  // The dialog uses Angular inject() in its constructor, so instantiate it in Angular's injection context.
  const component = TestBed.runInInjectionContext(() => new CatalogueActionDialog());
  const loading = component.open({id: 3}, 'transport', 1, 1);
  component.close();
  resolve([{id: 2}]);
  await loading;
  expect({ target: component.target(), stages: component.stages() }).toEqual({ target: null, stages: [] });
});

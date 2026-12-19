import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { CatalogueActions } from '../../services/catalogue-actions';
import { CatalogueWorkspace } from '../../services/catalogue-workspace';
import { CatalogueActionDialog } from './catalogue-action-dialog';

it('offers other active stages and sends no mutation when cancelled — active stage choices equals 2 entries', async () => {
  const execute = vi.fn();
  const stageOptions = vi
    .fn()
    .mockResolvedValue([
      { id: 1, retired: false },
      { id: 2, retired: false },
      { id: 3 },
      { id: 4, retired: true },
    ]);
  TestBed.configureTestingModule({
    providers: [
      { provide: CatalogueActions, useValue: { execute, prepare: async (row: unknown) => row } },
      { provide: CatalogueWorkspace, useValue: { stageOptions } },
    ],
  });
  // The dialog uses Angular inject() in its constructor, so instantiate it in Angular's injection context.
  const component = TestBed.runInInjectionContext(() => new CatalogueActionDialog());
  await component.open({ id: 3 }, 'transport', 1, 1);
  const activeStageChoices = component.stages();
  component.close();
  expect(activeStageChoices).toEqual([{ id: 2, retired: false }, { id: 3 }]);
});

it('offers other active stages and sends no mutation when cancelled — target result equals', async () => {
  const execute = vi.fn();
  const stageOptions = vi
    .fn()
    .mockResolvedValue([
      { id: 1, retired: false },
      { id: 2, retired: false },
      { id: 3 },
      { id: 4, retired: true },
    ]);
  TestBed.configureTestingModule({
    providers: [
      { provide: CatalogueActions, useValue: { execute, prepare: async (row: unknown) => row } },
      { provide: CatalogueWorkspace, useValue: { stageOptions } },
    ],
  });
  // The dialog uses Angular inject() in its constructor, so instantiate it in Angular's injection context.
  const component = TestBed.runInInjectionContext(() => new CatalogueActionDialog());
  await component.open({ id: 3 }, 'transport', 1, 1);
  component.stages();
  component.close();
  expect(component.target()).toEqual(null);
});

it('offers other active stages and sends no mutation when cancelled — execute call count equals 0', async () => {
  const execute = vi.fn();
  const stageOptions = vi
    .fn()
    .mockResolvedValue([
      { id: 1, retired: false },
      { id: 2, retired: false },
      { id: 3 },
      { id: 4, retired: true },
    ]);
  TestBed.configureTestingModule({
    providers: [
      { provide: CatalogueActions, useValue: { execute, prepare: async (row: unknown) => row } },
      { provide: CatalogueWorkspace, useValue: { stageOptions } },
    ],
  });
  // The dialog uses Angular inject() in its constructor, so instantiate it in Angular's injection context.
  const component = TestBed.runInInjectionContext(() => new CatalogueActionDialog());
  await component.open({ id: 3 }, 'transport', 1, 1);
  component.stages();
  component.close();
  expect(execute.mock.calls.length).toEqual(0);
});

it('retains the selected record and target after server rejection — component target? id is 3', async () => {
  const execute = vi.fn().mockRejectedValue(new Error('Denied'));
  const stageOptions = vi
    .fn()
    .mockResolvedValue([
      { id: 1, retired: false },
      { id: 2, retired: false },
      { id: 3 },
      { id: 4, retired: true },
    ]);
  TestBed.configureTestingModule({
    providers: [
      { provide: CatalogueActions, useValue: { execute, prepare: async (row: unknown) => row } },
      { provide: CatalogueWorkspace, useValue: { stageOptions } },
    ],
  });
  // The dialog uses Angular inject() in its constructor, so instantiate it in Angular's injection context.
  const component = TestBed.runInInjectionContext(() => new CatalogueActionDialog());
  await component.open({ id: 3 }, 'transport', 1, 1);
  component.stage.set(2);
  await component.confirm();
  expect(component.target()?.id).toBe(3);
});

it('retains the selected record and target after server rejection — stage result is 2', async () => {
  const execute = vi.fn().mockRejectedValue(new Error('Denied'));
  const stageOptions = vi
    .fn()
    .mockResolvedValue([
      { id: 1, retired: false },
      { id: 2, retired: false },
      { id: 3 },
      { id: 4, retired: true },
    ]);
  TestBed.configureTestingModule({
    providers: [
      { provide: CatalogueActions, useValue: { execute, prepare: async (row: unknown) => row } },
      { provide: CatalogueWorkspace, useValue: { stageOptions } },
    ],
  });
  // The dialog uses Angular inject() in its constructor, so instantiate it in Angular's injection context.
  const component = TestBed.runInInjectionContext(() => new CatalogueActionDialog());
  await component.open({ id: 3 }, 'transport', 1, 1);
  component.stage.set(2);
  await component.confirm();
  expect(component.stage()).toBe(2);
});

it('retains the selected record and target after server rejection — error result equals', async () => {
  const execute = vi.fn().mockRejectedValue(new Error('Denied'));
  const stageOptions = vi
    .fn()
    .mockResolvedValue([
      { id: 1, retired: false },
      { id: 2, retired: false },
      { id: 3 },
      { id: 4, retired: true },
    ]);
  TestBed.configureTestingModule({
    providers: [
      { provide: CatalogueActions, useValue: { execute, prepare: async (row: unknown) => row } },
      { provide: CatalogueWorkspace, useValue: { stageOptions } },
    ],
  });
  // The dialog uses Angular inject() in its constructor, so instantiate it in Angular's injection context.
  const component = TestBed.runInInjectionContext(() => new CatalogueActionDialog());
  await component.open({ id: 3 }, 'transport', 1, 1);
  component.stage.set(2);
  await component.confirm();
  expect(component.error()).toEqual(expect.stringContaining('could not be completed'));
});

it('retains the selected record and target after server rejection — busy result is false', async () => {
  const execute = vi.fn().mockRejectedValue(new Error('Denied'));
  const stageOptions = vi
    .fn()
    .mockResolvedValue([
      { id: 1, retired: false },
      { id: 2, retired: false },
      { id: 3 },
      { id: 4, retired: true },
    ]);
  TestBed.configureTestingModule({
    providers: [
      { provide: CatalogueActions, useValue: { execute, prepare: async (row: unknown) => row } },
      { provide: CatalogueWorkspace, useValue: { stageOptions } },
    ],
  });
  // The dialog uses Angular inject() in its constructor, so instantiate it in Angular's injection context.
  const component = TestBed.runInInjectionContext(() => new CatalogueActionDialog());
  await component.open({ id: 3 }, 'transport', 1, 1);
  component.stage.set(2);
  await component.confirm();
  expect(component.busy()).toBe(false);
});

it('ignores a stage request that finishes after the dialog is cancelled — target result equals', async () => {
  let resolve!: (value: { id: number }[]) => void;
  const stageOptions = vi.fn().mockReturnValue(
    new Promise<{ id: number }[]>((done) => {
      resolve = done;
    }),
  );
  const execute = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      { provide: CatalogueActions, useValue: { execute, prepare: async (row: unknown) => row } },
      { provide: CatalogueWorkspace, useValue: { stageOptions } },
    ],
  });
  // The dialog uses Angular inject() in its constructor, so instantiate it in Angular's injection context.
  const component = TestBed.runInInjectionContext(() => new CatalogueActionDialog());
  const loading = component.open({ id: 3 }, 'transport', 1, 1);
  component.close();
  resolve([{ id: 2 }]);
  await loading;
  expect(component.target()).toEqual(null);
});

it('ignores a stage request that finishes after the dialog is cancelled — stages result equals 0 entries', async () => {
  let resolve!: (value: { id: number }[]) => void;
  const stageOptions = vi.fn().mockReturnValue(
    new Promise<{ id: number }[]>((done) => {
      resolve = done;
    }),
  );
  const execute = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      { provide: CatalogueActions, useValue: { execute, prepare: async (row: unknown) => row } },
      { provide: CatalogueWorkspace, useValue: { stageOptions } },
    ],
  });
  // The dialog uses Angular inject() in its constructor, so instantiate it in Angular's injection context.
  const component = TestBed.runInInjectionContext(() => new CatalogueActionDialog());
  const loading = component.open({ id: 3 }, 'transport', 1, 1);
  component.close();
  resolve([{ id: 2 }]);
  await loading;
  expect(component.stages()).toEqual([]);
});

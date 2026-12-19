import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import type { Element, TestDataSet, TestPlanDefinition } from '../../generated/hateoas/types.gen';
import { TestPlanGraphValidationService } from './test-plan-graph-validation.service';
import { TestPlanModellerFeedbackService } from './test-plan-modeller-feedback.service';
import { TestPlanModellerService } from './test-plan-modeller.service';
import { TestPlanModellerSession } from './test-plan-modeller-session.service';
import { TestPlanModellerWorkspace } from '../../services/test-plan-modeller';

it('loads selected resources before importing their stored graph — graph reset call count equals 1', async () => {
  const definition: TestPlanDefinition = { label: 'Stored plan', testSteps: [] };
  const savedElements = [{ id: 4, label: 'Email' }] as Element[];
  const savedTestData = [{ id: 8, label: 'Profile' }] as TestDataSet[];
  const graph = {
    reset: vi.fn(),
    importDefinition: vi.fn(),
    canSaveTestPlanDefinition: vi.fn(() => true),
    updatePlanLabel: vi.fn(),
    testPlanDefinition: () => definition,
  };
  const workspace = {
    loadElements: vi.fn().mockResolvedValue(savedElements),
    loadDefinition: vi.fn().mockResolvedValue(definition),
    loadTestDataSets: vi.fn().mockResolvedValue(savedTestData),
    create: vi.fn(),
  };
  const validation = { loadServerLimits: vi.fn().mockResolvedValue(undefined) };
  TestBed.configureTestingModule({
    providers: [
      { provide: TestPlanModellerService, useValue: graph },
      { provide: TestPlanModellerWorkspace, useValue: workspace },
      { provide: TestPlanGraphValidationService, useValue: validation },
      TestPlanModellerFeedbackService,
    ],
  });
  const session = TestBed.inject(TestPlanModellerSession);

  await session.loadWorkspace(1, 2, 3);

  expect(graph.reset.mock.calls.length).toEqual(1);
});

it('loads selected resources before importing their stored graph — graph import definition mock calls[0] equals 2 entries', async () => {
  const definition: TestPlanDefinition = { label: 'Stored plan', testSteps: [] };
  const savedElements = [{ id: 4, label: 'Email' }] as Element[];
  const savedTestData = [{ id: 8, label: 'Profile' }] as TestDataSet[];
  const graph = {
    reset: vi.fn(),
    importDefinition: vi.fn(),
    canSaveTestPlanDefinition: vi.fn(() => true),
    updatePlanLabel: vi.fn(),
    testPlanDefinition: () => definition,
  };
  const workspace = {
    loadElements: vi.fn().mockResolvedValue(savedElements),
    loadDefinition: vi.fn().mockResolvedValue(definition),
    loadTestDataSets: vi.fn().mockResolvedValue(savedTestData),
    create: vi.fn(),
  };
  const validation = { loadServerLimits: vi.fn().mockResolvedValue(undefined) };
  TestBed.configureTestingModule({
    providers: [
      { provide: TestPlanModellerService, useValue: graph },
      { provide: TestPlanModellerWorkspace, useValue: workspace },
      { provide: TestPlanGraphValidationService, useValue: validation },
      TestPlanModellerFeedbackService,
    ],
  });
  const session = TestBed.inject(TestPlanModellerSession);

  await session.loadWorkspace(1, 2, 3);

  expect(graph.importDefinition.mock.calls[0]).toEqual([definition, savedElements]);
});

it('loads selected resources before importing their stored graph — elements result equals', async () => {
  const definition: TestPlanDefinition = { label: 'Stored plan', testSteps: [] };
  const savedElements = [{ id: 4, label: 'Email' }] as Element[];
  const savedTestData = [{ id: 8, label: 'Profile' }] as TestDataSet[];
  const graph = {
    reset: vi.fn(),
    importDefinition: vi.fn(),
    canSaveTestPlanDefinition: vi.fn(() => true),
    updatePlanLabel: vi.fn(),
    testPlanDefinition: () => definition,
  };
  const workspace = {
    loadElements: vi.fn().mockResolvedValue(savedElements),
    loadDefinition: vi.fn().mockResolvedValue(definition),
    loadTestDataSets: vi.fn().mockResolvedValue(savedTestData),
    create: vi.fn(),
  };
  const validation = { loadServerLimits: vi.fn().mockResolvedValue(undefined) };
  TestBed.configureTestingModule({
    providers: [
      { provide: TestPlanModellerService, useValue: graph },
      { provide: TestPlanModellerWorkspace, useValue: workspace },
      { provide: TestPlanGraphValidationService, useValue: validation },
      TestPlanModellerFeedbackService,
    ],
  });
  const session = TestBed.inject(TestPlanModellerSession);

  await session.loadWorkspace(1, 2, 3);

  expect(session.elements()).toEqual(savedElements);
});

it('loads selected resources before importing their stored graph — test data sets result equals', async () => {
  const definition: TestPlanDefinition = { label: 'Stored plan', testSteps: [] };
  const savedElements = [{ id: 4, label: 'Email' }] as Element[];
  const savedTestData = [{ id: 8, label: 'Profile' }] as TestDataSet[];
  const graph = {
    reset: vi.fn(),
    importDefinition: vi.fn(),
    canSaveTestPlanDefinition: vi.fn(() => true),
    updatePlanLabel: vi.fn(),
    testPlanDefinition: () => definition,
  };
  const workspace = {
    loadElements: vi.fn().mockResolvedValue(savedElements),
    loadDefinition: vi.fn().mockResolvedValue(definition),
    loadTestDataSets: vi.fn().mockResolvedValue(savedTestData),
    create: vi.fn(),
  };
  const validation = { loadServerLimits: vi.fn().mockResolvedValue(undefined) };
  TestBed.configureTestingModule({
    providers: [
      { provide: TestPlanModellerService, useValue: graph },
      { provide: TestPlanModellerWorkspace, useValue: workspace },
      { provide: TestPlanGraphValidationService, useValue: validation },
      TestPlanModellerFeedbackService,
    ],
  });
  const session = TestBed.inject(TestPlanModellerSession);

  await session.loadWorkspace(1, 2, 3);

  expect(session.testDataSets()).toEqual(savedTestData);
});

it('loads selected resources before importing their stored graph — message result equals', async () => {
  const definition: TestPlanDefinition = { label: 'Stored plan', testSteps: [] };
  const savedElements = [{ id: 4, label: 'Email' }] as Element[];
  const savedTestData = [{ id: 8, label: 'Profile' }] as TestDataSet[];
  const graph = {
    reset: vi.fn(),
    importDefinition: vi.fn(),
    canSaveTestPlanDefinition: vi.fn(() => true),
    updatePlanLabel: vi.fn(),
    testPlanDefinition: () => definition,
  };
  const workspace = {
    loadElements: vi.fn().mockResolvedValue(savedElements),
    loadDefinition: vi.fn().mockResolvedValue(definition),
    loadTestDataSets: vi.fn().mockResolvedValue(savedTestData),
    create: vi.fn(),
  };
  const validation = { loadServerLimits: vi.fn().mockResolvedValue(undefined) };
  TestBed.configureTestingModule({
    providers: [
      { provide: TestPlanModellerService, useValue: graph },
      { provide: TestPlanModellerWorkspace, useValue: workspace },
      { provide: TestPlanGraphValidationService, useValue: validation },
      TestPlanModellerFeedbackService,
    ],
  });
  const session = TestBed.inject(TestPlanModellerSession);

  await session.loadWorkspace(1, 2, 3);

  expect(session.message()).toEqual(expect.stringContaining('Saving creates a new test plan'));
});

it('loads selected resources before importing their stored graph — loading result equals false', async () => {
  const definition: TestPlanDefinition = { label: 'Stored plan', testSteps: [] };
  const savedElements = [{ id: 4, label: 'Email' }] as Element[];
  const savedTestData = [{ id: 8, label: 'Profile' }] as TestDataSet[];
  const graph = {
    reset: vi.fn(),
    importDefinition: vi.fn(),
    canSaveTestPlanDefinition: vi.fn(() => true),
    updatePlanLabel: vi.fn(),
    testPlanDefinition: () => definition,
  };
  const workspace = {
    loadElements: vi.fn().mockResolvedValue(savedElements),
    loadDefinition: vi.fn().mockResolvedValue(definition),
    loadTestDataSets: vi.fn().mockResolvedValue(savedTestData),
    create: vi.fn(),
  };
  const validation = { loadServerLimits: vi.fn().mockResolvedValue(undefined) };
  TestBed.configureTestingModule({
    providers: [
      { provide: TestPlanModellerService, useValue: graph },
      { provide: TestPlanModellerWorkspace, useValue: workspace },
      { provide: TestPlanGraphValidationService, useValue: validation },
      TestPlanModellerFeedbackService,
    ],
  });
  const session = TestBed.inject(TestPlanModellerSession);

  await session.loadWorkspace(1, 2, 3);

  expect(session.loading()).toEqual(false);
});

it('ignores a late response from a previous workspace selection', async () => {
  let resolveOldElements!: (value: Element[]) => void;
  const oldElements = new Promise<Element[]>((resolve) => {
    resolveOldElements = resolve;
  });
  const newestElements = [{ id: 2, label: 'Current' }] as Element[];
  const graph = {
    reset: vi.fn(),
    importDefinition: vi.fn(),
    canSaveTestPlanDefinition: vi.fn(() => true),
    updatePlanLabel: vi.fn(),
    testPlanDefinition: vi.fn(),
  };
  const workspace = {
    loadElements: vi.fn().mockReturnValueOnce(oldElements).mockResolvedValueOnce(newestElements),
    loadDefinition: vi.fn().mockResolvedValue(null),
    loadTestDataSets: vi.fn().mockResolvedValue([]),
    create: vi.fn(),
  };
  const validation = { loadServerLimits: vi.fn().mockResolvedValue(undefined) };
  TestBed.configureTestingModule({
    providers: [
      { provide: TestPlanModellerService, useValue: graph },
      { provide: TestPlanModellerWorkspace, useValue: workspace },
      { provide: TestPlanGraphValidationService, useValue: validation },
      TestPlanModellerFeedbackService,
    ],
  });
  const session = TestBed.inject(TestPlanModellerSession);
  const oldRequest = session.loadWorkspace(1, 1, null);

  await session.loadWorkspace(2, 2, null);
  resolveOldElements([{ id: 1, label: 'Stale' }] as Element[]);
  await oldRequest;

  expect(session.elements()).toEqual(newestElements);
});

it('trims the plan name before submitting the graph definition — created equals true', async () => {
  const definition: TestPlanDefinition = { label: 'Stored plan', testSteps: [] };
  const graph = {
    reset: vi.fn(),
    importDefinition: vi.fn(),
    canSaveTestPlanDefinition: vi.fn(() => true),
    updatePlanLabel: vi.fn(),
    testPlanDefinition: () => definition,
  };
  const workspace = {
    loadElements: vi.fn().mockResolvedValue([]),
    loadDefinition: vi.fn().mockResolvedValue(null),
    loadTestDataSets: vi.fn().mockResolvedValue([]),
    create: vi.fn().mockResolvedValue({ label: 'New plan' }),
  };
  const validation = { loadServerLimits: vi.fn().mockResolvedValue(undefined) };
  TestBed.configureTestingModule({
    providers: [
      { provide: TestPlanModellerService, useValue: graph },
      { provide: TestPlanModellerWorkspace, useValue: workspace },
      { provide: TestPlanGraphValidationService, useValue: validation },
      TestPlanModellerFeedbackService,
    ],
  });
  const session = TestBed.inject(TestPlanModellerSession);

  const created = await session.createTestPlan(1, 2, '  Checkout  ');

  expect(created).toEqual(true);
});

it('trims the plan name before submitting the graph definition — graph update plan label mock calls[0][0] equals Checkout', async () => {
  const definition: TestPlanDefinition = { label: 'Stored plan', testSteps: [] };
  const graph = {
    reset: vi.fn(),
    importDefinition: vi.fn(),
    canSaveTestPlanDefinition: vi.fn(() => true),
    updatePlanLabel: vi.fn(),
    testPlanDefinition: () => definition,
  };
  const workspace = {
    loadElements: vi.fn().mockResolvedValue([]),
    loadDefinition: vi.fn().mockResolvedValue(null),
    loadTestDataSets: vi.fn().mockResolvedValue([]),
    create: vi.fn().mockResolvedValue({ label: 'New plan' }),
  };
  const validation = { loadServerLimits: vi.fn().mockResolvedValue(undefined) };
  TestBed.configureTestingModule({
    providers: [
      { provide: TestPlanModellerService, useValue: graph },
      { provide: TestPlanModellerWorkspace, useValue: workspace },
      { provide: TestPlanGraphValidationService, useValue: validation },
      TestPlanModellerFeedbackService,
    ],
  });
  const session = TestBed.inject(TestPlanModellerSession);

  await session.createTestPlan(1, 2, '  Checkout  ');

  expect(graph.updatePlanLabel.mock.calls[0][0]).toEqual('Checkout');
});

it('trims the plan name before submitting the graph definition — workspace create mock calls[0] equals 3 entries', async () => {
  const definition: TestPlanDefinition = { label: 'Stored plan', testSteps: [] };
  const graph = {
    reset: vi.fn(),
    importDefinition: vi.fn(),
    canSaveTestPlanDefinition: vi.fn(() => true),
    updatePlanLabel: vi.fn(),
    testPlanDefinition: () => definition,
  };
  const workspace = {
    loadElements: vi.fn().mockResolvedValue([]),
    loadDefinition: vi.fn().mockResolvedValue(null),
    loadTestDataSets: vi.fn().mockResolvedValue([]),
    create: vi.fn().mockResolvedValue({ label: 'New plan' }),
  };
  const validation = { loadServerLimits: vi.fn().mockResolvedValue(undefined) };
  TestBed.configureTestingModule({
    providers: [
      { provide: TestPlanModellerService, useValue: graph },
      { provide: TestPlanModellerWorkspace, useValue: workspace },
      { provide: TestPlanGraphValidationService, useValue: validation },
      TestPlanModellerFeedbackService,
    ],
  });
  const session = TestBed.inject(TestPlanModellerSession);

  await session.createTestPlan(1, 2, '  Checkout  ');

  expect(workspace.create.mock.calls[0]).toEqual([1, 2, definition]);
});

it('trims the plan name before submitting the graph definition — message result equals', async () => {
  const definition: TestPlanDefinition = { label: 'Stored plan', testSteps: [] };
  const graph = {
    reset: vi.fn(),
    importDefinition: vi.fn(),
    canSaveTestPlanDefinition: vi.fn(() => true),
    updatePlanLabel: vi.fn(),
    testPlanDefinition: () => definition,
  };
  const workspace = {
    loadElements: vi.fn().mockResolvedValue([]),
    loadDefinition: vi.fn().mockResolvedValue(null),
    loadTestDataSets: vi.fn().mockResolvedValue([]),
    create: vi.fn().mockResolvedValue({ label: 'New plan' }),
  };
  const validation = { loadServerLimits: vi.fn().mockResolvedValue(undefined) };
  TestBed.configureTestingModule({
    providers: [
      { provide: TestPlanModellerService, useValue: graph },
      { provide: TestPlanModellerWorkspace, useValue: workspace },
      { provide: TestPlanGraphValidationService, useValue: validation },
      TestPlanModellerFeedbackService,
    ],
  });
  const session = TestBed.inject(TestPlanModellerSession);

  await session.createTestPlan(1, 2, '  Checkout  ');

  expect(session.message()).toEqual(expect.stringContaining('New plan'));
});

it('trims the plan name before submitting the graph definition — saving result equals false', async () => {
  const definition: TestPlanDefinition = { label: 'Stored plan', testSteps: [] };
  const graph = {
    reset: vi.fn(),
    importDefinition: vi.fn(),
    canSaveTestPlanDefinition: vi.fn(() => true),
    updatePlanLabel: vi.fn(),
    testPlanDefinition: () => definition,
  };
  const workspace = {
    loadElements: vi.fn().mockResolvedValue([]),
    loadDefinition: vi.fn().mockResolvedValue(null),
    loadTestDataSets: vi.fn().mockResolvedValue([]),
    create: vi.fn().mockResolvedValue({ label: 'New plan' }),
  };
  const validation = { loadServerLimits: vi.fn().mockResolvedValue(undefined) };
  TestBed.configureTestingModule({
    providers: [
      { provide: TestPlanModellerService, useValue: graph },
      { provide: TestPlanModellerWorkspace, useValue: workspace },
      { provide: TestPlanGraphValidationService, useValue: validation },
      TestPlanModellerFeedbackService,
    ],
  });
  const session = TestBed.inject(TestPlanModellerSession);

  await session.createTestPlan(1, 2, '  Checkout  ');

  expect(session.saving()).toEqual(false);
});

it('does not submit a plan when the graph is invalid — created equals false', async () => {
  const graph = {
    reset: vi.fn(),
    importDefinition: vi.fn(),
    canSaveTestPlanDefinition: vi.fn(() => false),
    updatePlanLabel: vi.fn(),
    testPlanDefinition: vi.fn(),
  };
  const workspace = {
    loadElements: vi.fn().mockResolvedValue([]),
    loadDefinition: vi.fn().mockResolvedValue(null),
    loadTestDataSets: vi.fn().mockResolvedValue([]),
    create: vi.fn(),
  };
  const validation = { loadServerLimits: vi.fn().mockResolvedValue(undefined) };
  TestBed.configureTestingModule({
    providers: [
      { provide: TestPlanModellerService, useValue: graph },
      { provide: TestPlanModellerWorkspace, useValue: workspace },
      { provide: TestPlanGraphValidationService, useValue: validation },
      TestPlanModellerFeedbackService,
    ],
  });
  const session = TestBed.inject(TestPlanModellerSession);

  const created = await session.createTestPlan(1, 2, 'Plan');

  expect(created).toEqual(false);
});

it('does not submit a plan when the graph is invalid — workspace create call count equals 0', async () => {
  const graph = {
    reset: vi.fn(),
    importDefinition: vi.fn(),
    canSaveTestPlanDefinition: vi.fn(() => false),
    updatePlanLabel: vi.fn(),
    testPlanDefinition: vi.fn(),
  };
  const workspace = {
    loadElements: vi.fn().mockResolvedValue([]),
    loadDefinition: vi.fn().mockResolvedValue(null),
    loadTestDataSets: vi.fn().mockResolvedValue([]),
    create: vi.fn(),
  };
  const validation = { loadServerLimits: vi.fn().mockResolvedValue(undefined) };
  TestBed.configureTestingModule({
    providers: [
      { provide: TestPlanModellerService, useValue: graph },
      { provide: TestPlanModellerWorkspace, useValue: workspace },
      { provide: TestPlanGraphValidationService, useValue: validation },
      TestPlanModellerFeedbackService,
    ],
  });
  const session = TestBed.inject(TestPlanModellerSession);

  await session.createTestPlan(1, 2, 'Plan');

  expect(workspace.create.mock.calls.length).toEqual(0);
});

it('does not submit a plan with a blank name — created equals false', async () => {
  const definition: TestPlanDefinition = { label: 'Stored plan', testSteps: [] };
  const graph = {
    reset: vi.fn(),
    importDefinition: vi.fn(),
    canSaveTestPlanDefinition: vi.fn(() => true),
    updatePlanLabel: vi.fn(),
    testPlanDefinition: () => definition,
  };
  const workspace = {
    loadElements: vi.fn().mockResolvedValue([]),
    loadDefinition: vi.fn().mockResolvedValue(null),
    loadTestDataSets: vi.fn().mockResolvedValue([]),
    create: vi.fn(),
  };
  const validation = { loadServerLimits: vi.fn().mockResolvedValue(undefined) };
  TestBed.configureTestingModule({
    providers: [
      { provide: TestPlanModellerService, useValue: graph },
      { provide: TestPlanModellerWorkspace, useValue: workspace },
      { provide: TestPlanGraphValidationService, useValue: validation },
      TestPlanModellerFeedbackService,
    ],
  });
  const session = TestBed.inject(TestPlanModellerSession);

  const created = await session.createTestPlan(1, 2, '   ');

  expect(created).toEqual(false);
});

it('does not submit a plan with a blank name — workspace create call count equals 0', async () => {
  const definition: TestPlanDefinition = { label: 'Stored plan', testSteps: [] };
  const graph = {
    reset: vi.fn(),
    importDefinition: vi.fn(),
    canSaveTestPlanDefinition: vi.fn(() => true),
    updatePlanLabel: vi.fn(),
    testPlanDefinition: () => definition,
  };
  const workspace = {
    loadElements: vi.fn().mockResolvedValue([]),
    loadDefinition: vi.fn().mockResolvedValue(null),
    loadTestDataSets: vi.fn().mockResolvedValue([]),
    create: vi.fn(),
  };
  const validation = { loadServerLimits: vi.fn().mockResolvedValue(undefined) };
  TestBed.configureTestingModule({
    providers: [
      { provide: TestPlanModellerService, useValue: graph },
      { provide: TestPlanModellerWorkspace, useValue: workspace },
      { provide: TestPlanGraphValidationService, useValue: validation },
      TestPlanModellerFeedbackService,
    ],
  });
  const session = TestBed.inject(TestPlanModellerSession);

  await session.createTestPlan(1, 2, '   ');

  expect(workspace.create.mock.calls.length).toEqual(0);
});

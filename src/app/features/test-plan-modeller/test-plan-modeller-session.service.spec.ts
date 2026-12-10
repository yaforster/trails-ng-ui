import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import type { Element, TestDataSet, TestPlanDefinition } from '../../generated/hateoas/types.gen';
import { TestPlanGraphValidationService } from './test-plan-graph-validation.service';
import { TestPlanModellerFeedbackService } from './test-plan-modeller-feedback.service';
import { TestPlanModellerService } from './test-plan-modeller.service';
import { TestPlanModellerSession } from './test-plan-modeller-session.service';
import { TestPlanModellerWorkspace } from '../../services/test-plan-modeller';

it('loads selected resources before importing their stored graph', async () => {
  const definition: TestPlanDefinition = { label: 'Stored plan', testSteps: [] };
  const savedElements = [{ id: 4, label: 'Email' }] as Element[];
  const savedTestData = [{ id: 8, label: 'Profile' }] as TestDataSet[];
  const graph = {
    reset: vi.fn(), importDefinition: vi.fn(), canSaveTestPlanDefinition: vi.fn(() => true),
    updatePlanLabel: vi.fn(), testPlanDefinition: () => definition,
  };
  const workspace = {
    loadElements: vi.fn().mockResolvedValue(savedElements),
    loadDefinition: vi.fn().mockResolvedValue(definition),
    loadTestDataSets: vi.fn().mockResolvedValue(savedTestData),
    create: vi.fn(),
  };
  const validation = { loadServerLimits: vi.fn().mockResolvedValue(undefined) };
  TestBed.configureTestingModule({ providers: [
    { provide: TestPlanModellerService, useValue: graph },
    { provide: TestPlanModellerWorkspace, useValue: workspace },
    { provide: TestPlanGraphValidationService, useValue: validation },
    TestPlanModellerFeedbackService,
  ] });
  const session = TestBed.inject(TestPlanModellerSession);

  await session.loadWorkspace(1, 2, 3);

  expect({ resetCount: graph.reset.mock.calls.length, importedGraph: graph.importDefinition.mock.calls[0],
    elements: session.elements(), testDataSets: session.testDataSets(), message: session.message(),
    loading: session.loading() }).toEqual({ resetCount: 1, importedGraph: [definition, savedElements],
    elements: savedElements, testDataSets: savedTestData,
    message: expect.stringContaining('Saving creates a new test plan'), loading: false });
});

it('ignores a late response from a previous workspace selection', async () => {
  let resolveOldElements!: (value: Element[]) => void;
  const oldElements = new Promise<Element[]>(resolve => { resolveOldElements = resolve; });
  const newestElements = [{ id: 2, label: 'Current' }] as Element[];
  const graph = {
    reset: vi.fn(), importDefinition: vi.fn(), canSaveTestPlanDefinition: vi.fn(() => true),
    updatePlanLabel: vi.fn(), testPlanDefinition: vi.fn(),
  };
  const workspace = {
    loadElements: vi.fn().mockReturnValueOnce(oldElements).mockResolvedValueOnce(newestElements),
    loadDefinition: vi.fn().mockResolvedValue(null), loadTestDataSets: vi.fn().mockResolvedValue([]), create: vi.fn(),
  };
  const validation = { loadServerLimits: vi.fn().mockResolvedValue(undefined) };
  TestBed.configureTestingModule({ providers: [
    { provide: TestPlanModellerService, useValue: graph },
    { provide: TestPlanModellerWorkspace, useValue: workspace },
    { provide: TestPlanGraphValidationService, useValue: validation },
    TestPlanModellerFeedbackService,
  ] });
  const session = TestBed.inject(TestPlanModellerSession);
  const oldRequest = session.loadWorkspace(1, 1, null);

  await session.loadWorkspace(2, 2, null);
  resolveOldElements([{ id: 1, label: 'Stale' }] as Element[]);
  await oldRequest;

  expect(session.elements()).toEqual(newestElements);
});

it('trims the plan name before submitting the graph definition', async () => {
  const definition: TestPlanDefinition = { label: 'Stored plan', testSteps: [] };
  const graph = {
    reset: vi.fn(), importDefinition: vi.fn(), canSaveTestPlanDefinition: vi.fn(() => true),
    updatePlanLabel: vi.fn(), testPlanDefinition: () => definition,
  };
  const workspace = {
    loadElements: vi.fn().mockResolvedValue([]), loadDefinition: vi.fn().mockResolvedValue(null),
    loadTestDataSets: vi.fn().mockResolvedValue([]), create: vi.fn().mockResolvedValue({ label: 'New plan' }),
  };
  const validation = { loadServerLimits: vi.fn().mockResolvedValue(undefined) };
  TestBed.configureTestingModule({ providers: [
    { provide: TestPlanModellerService, useValue: graph },
    { provide: TestPlanModellerWorkspace, useValue: workspace },
    { provide: TestPlanGraphValidationService, useValue: validation },
    TestPlanModellerFeedbackService,
  ] });
  const session = TestBed.inject(TestPlanModellerSession);

  const created = await session.createTestPlan(1, 2, '  Checkout  ');

  expect({ created, label: graph.updatePlanLabel.mock.calls[0][0], createArguments: workspace.create.mock.calls[0],
    message: session.message(), saving: session.saving() }).toEqual({ created: true, label: 'Checkout',
    createArguments: [1, 2, definition], message: expect.stringContaining('New plan'), saving: false });
});

it('does not submit a plan when the graph is invalid', async () => {
  const graph = {
    reset: vi.fn(), importDefinition: vi.fn(), canSaveTestPlanDefinition: vi.fn(() => false),
    updatePlanLabel: vi.fn(), testPlanDefinition: vi.fn(),
  };
  const workspace = {
    loadElements: vi.fn().mockResolvedValue([]), loadDefinition: vi.fn().mockResolvedValue(null),
    loadTestDataSets: vi.fn().mockResolvedValue([]), create: vi.fn(),
  };
  const validation = { loadServerLimits: vi.fn().mockResolvedValue(undefined) };
  TestBed.configureTestingModule({ providers: [
    { provide: TestPlanModellerService, useValue: graph },
    { provide: TestPlanModellerWorkspace, useValue: workspace },
    { provide: TestPlanGraphValidationService, useValue: validation },
    TestPlanModellerFeedbackService,
  ] });
  const session = TestBed.inject(TestPlanModellerSession);

  const created = await session.createTestPlan(1, 2, 'Plan');

  expect({ created, createCount: workspace.create.mock.calls.length }).toEqual({ created: false, createCount: 0 });
});

it('does not submit a plan with a blank name', async () => {
  const definition: TestPlanDefinition = { label: 'Stored plan', testSteps: [] };
  const graph = {
    reset: vi.fn(), importDefinition: vi.fn(), canSaveTestPlanDefinition: vi.fn(() => true),
    updatePlanLabel: vi.fn(), testPlanDefinition: () => definition,
  };
  const workspace = {
    loadElements: vi.fn().mockResolvedValue([]), loadDefinition: vi.fn().mockResolvedValue(null),
    loadTestDataSets: vi.fn().mockResolvedValue([]), create: vi.fn(),
  };
  const validation = { loadServerLimits: vi.fn().mockResolvedValue(undefined) };
  TestBed.configureTestingModule({ providers: [
    { provide: TestPlanModellerService, useValue: graph },
    { provide: TestPlanModellerWorkspace, useValue: workspace },
    { provide: TestPlanGraphValidationService, useValue: validation },
    TestPlanModellerFeedbackService,
  ] });
  const session = TestBed.inject(TestPlanModellerSession);

  const created = await session.createTestPlan(1, 2, '   ');

  expect({ created, createCount: workspace.create.mock.calls.length }).toEqual({ created: false, createCount: 0 });
});

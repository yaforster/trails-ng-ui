import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { ApiTransport } from './api-transport';
import { DataManagement } from './data-management';
import { TestPlanModellerWorkspace } from './test-plan-modeller';

it('creates a test plan only through the collection create link', async () => {
  const request = vi.fn();
  const data = { elements: vi.fn(), testData: vi.fn() };
  TestBed.configureTestingModule({ providers: [
    { provide: ApiTransport, useValue: { request } },
    { provide: DataManagement, useValue: data },
  ] });
  request.mockResolvedValueOnce({ data: {
    items: [], totalPages: 0, _links: { create: { href: '/tenant/test-plans', method: 'PUT' } },
  } }).mockResolvedValueOnce({ data: { id: 12, label: 'Checkout' } });
  const definition = { label: 'Checkout', testSteps: [] };

  const workspace = TestBed.inject(TestPlanModellerWorkspace);
  const createdPlan = await workspace.create(2, 4, definition);
  const collectionRequest = request.mock.calls[0][0];
  const createRequest = request.mock.calls[1][0];
  expect({ createdPlan, collectionRequest, createRequest }).toMatchObject({
    createdPlan: { id: 12, label: 'Checkout' },
    collectionRequest: { path: '/api/applications/2/stages/4/testPlans?page=0&size=1' },
    createRequest: { href: '/tenant/test-plans', method: 'PUT', body: JSON.stringify(definition) },
  });
});

it('does not send a plan when the collection does not advertise PUT create', async () => {
  const request = vi.fn();
  const data = { elements: vi.fn(), testData: vi.fn() };
  TestBed.configureTestingModule({ providers: [
    { provide: ApiTransport, useValue: { request } },
    { provide: DataManagement, useValue: data },
  ] });
  request.mockResolvedValue({ data: {
    items: [], totalPages: 0, _links: { create: { href: '/tenant/test-plans', method: 'POST' } },
  } });

  let failureMessage: string | undefined;
  try {
    await TestBed.inject(TestPlanModellerWorkspace).create(2, 4, { label: 'Plan', testSteps: [] });
  } catch (error) {
    if (error instanceof Error) {
      failureMessage = error.message;
    }
  }
  expect({ failureMessage, requestCount: request.mock.calls.length })
    .toMatchObject({ failureMessage: expect.stringContaining('does not offer a create operation'), requestCount: 1 });
});

it('rejects a zero application ID before requesting the collection', async () => {
  const request = vi.fn();
  const data = { elements: vi.fn(), testData: vi.fn() };
  TestBed.configureTestingModule({ providers: [
    { provide: ApiTransport, useValue: { request } },
    { provide: DataManagement, useValue: data },
  ] });
  let failureMessage: string | undefined;
  try {
    await TestBed.inject(TestPlanModellerWorkspace).create(0, 4, { label: 'Plan', testSteps: [] });
  } catch (error) {
    if (error instanceof Error) {
      failureMessage = error.message;
    }
  }
  expect({ failureMessage, requestCount: request.mock.calls.length })
    .toMatchObject({ failureMessage: expect.stringContaining('valid test plan resource ID'), requestCount: 0 });
});

import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { ApiTransport } from './api-transport';
import { DataManagement } from './data-management';
import { TestPlanModellerWorkspace } from './test-plan-modeller';

it('creates a test plan only through the collection create link — created plan includes id 12, label Checkout', async () => {
  const request = vi.fn();
  const data = { elements: vi.fn(), testData: vi.fn() };
  TestBed.configureTestingModule({
    providers: [
      { provide: ApiTransport, useValue: { request } },
      { provide: DataManagement, useValue: data },
    ],
  });
  request
    .mockResolvedValueOnce({
      data: {
        items: [],
        totalPages: 0,
        _links: { create: { href: '/tenant/test-plans', method: 'PUT' } },
      },
    })
    .mockResolvedValueOnce({ data: { id: 12, label: 'Checkout' } });
  const definition = { label: 'Checkout', testSteps: [] };

  const workspace = TestBed.inject(TestPlanModellerWorkspace);
  const createdPlan = await workspace.create(2, 4, definition);

  expect(createdPlan).toMatchObject({ id: 12, label: 'Checkout' });
});

it('creates a test plan only through the collection create link — collection request includes path /api/applications/2/stages/4/testPlans?page=0&size=1', async () => {
  const request = vi.fn();
  const data = { elements: vi.fn(), testData: vi.fn() };
  TestBed.configureTestingModule({
    providers: [
      { provide: ApiTransport, useValue: { request } },
      { provide: DataManagement, useValue: data },
    ],
  });
  request
    .mockResolvedValueOnce({
      data: {
        items: [],
        totalPages: 0,
        _links: { create: { href: '/tenant/test-plans', method: 'PUT' } },
      },
    })
    .mockResolvedValueOnce({ data: { id: 12, label: 'Checkout' } });
  const definition = { label: 'Checkout', testSteps: [] };

  const workspace = TestBed.inject(TestPlanModellerWorkspace);
  await workspace.create(2, 4, definition);
  const collectionRequest = request.mock.calls[0][0];

  expect(collectionRequest).toMatchObject({
    path: '/api/applications/2/stages/4/testPlans?page=0&size=1',
  });
});

it('creates a test plan only through the collection create link — create request includes href /tenant/test-plans, method PUT, body', async () => {
  const request = vi.fn();
  const data = { elements: vi.fn(), testData: vi.fn() };
  TestBed.configureTestingModule({
    providers: [
      { provide: ApiTransport, useValue: { request } },
      { provide: DataManagement, useValue: data },
    ],
  });
  request
    .mockResolvedValueOnce({
      data: {
        items: [],
        totalPages: 0,
        _links: { create: { href: '/tenant/test-plans', method: 'PUT' } },
      },
    })
    .mockResolvedValueOnce({ data: { id: 12, label: 'Checkout' } });
  const definition = { label: 'Checkout', testSteps: [] };

  const workspace = TestBed.inject(TestPlanModellerWorkspace);
  await workspace.create(2, 4, definition);

  const createRequest = request.mock.calls[1][0];
  expect(createRequest).toMatchObject({
    href: '/tenant/test-plans',
    method: 'PUT',
    body: JSON.stringify(definition),
  });
});

it('does not send a plan when the collection does not advertise PUT create — failure message equals', async () => {
  const request = vi.fn();
  const data = { elements: vi.fn(), testData: vi.fn() };
  TestBed.configureTestingModule({
    providers: [
      { provide: ApiTransport, useValue: { request } },
      { provide: DataManagement, useValue: data },
    ],
  });
  request.mockResolvedValue({
    data: {
      items: [],
      totalPages: 0,
      _links: { create: { href: '/tenant/test-plans', method: 'POST' } },
    },
  });

  let failureMessage: string | undefined;
  try {
    await TestBed.inject(TestPlanModellerWorkspace).create(2, 4, { label: 'Plan', testSteps: [] });
  } catch (error) {
    if (error instanceof Error) {
      failureMessage = error.message;
    }
  }
  expect(failureMessage).toEqual(expect.stringContaining('does not offer a create operation'));
});

it('does not send a plan when the collection does not advertise PUT create — request call count is 1', async () => {
  const request = vi.fn();
  const data = { elements: vi.fn(), testData: vi.fn() };
  TestBed.configureTestingModule({
    providers: [
      { provide: ApiTransport, useValue: { request } },
      { provide: DataManagement, useValue: data },
    ],
  });
  request.mockResolvedValue({
    data: {
      items: [],
      totalPages: 0,
      _links: { create: { href: '/tenant/test-plans', method: 'POST' } },
    },
  });

  try {
    await TestBed.inject(TestPlanModellerWorkspace).create(2, 4, { label: 'Plan', testSteps: [] });
  } catch (error) {
    if (error instanceof Error) {
    }
  }
  expect(request.mock.calls.length).toBe(1);
});

it('rejects a zero application ID before requesting the collection — failure message equals', async () => {
  const request = vi.fn();
  const data = { elements: vi.fn(), testData: vi.fn() };
  TestBed.configureTestingModule({
    providers: [
      { provide: ApiTransport, useValue: { request } },
      { provide: DataManagement, useValue: data },
    ],
  });
  let failureMessage: string | undefined;
  try {
    await TestBed.inject(TestPlanModellerWorkspace).create(0, 4, { label: 'Plan', testSteps: [] });
  } catch (error) {
    if (error instanceof Error) {
      failureMessage = error.message;
    }
  }
  expect(failureMessage).toEqual(expect.stringContaining('valid test plan resource ID'));
});

it('rejects a zero application ID before requesting the collection — request call count is 0', async () => {
  const request = vi.fn();
  const data = { elements: vi.fn(), testData: vi.fn() };
  TestBed.configureTestingModule({
    providers: [
      { provide: ApiTransport, useValue: { request } },
      { provide: DataManagement, useValue: data },
    ],
  });

  try {
    await TestBed.inject(TestPlanModellerWorkspace).create(0, 4, { label: 'Plan', testSteps: [] });
  } catch (error) {
    if (error instanceof Error) {
    }
  }
  expect(request.mock.calls.length).toBe(0);
});

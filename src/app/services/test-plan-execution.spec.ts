import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { ApiTransport } from './api-transport';
import { ExecutionEvents } from './execution-events';
import { TestPlanExecution } from './test-plan-execution';

it.each([
  ['SUCCESS', 'Test run passed.', 'success'],
  ['FAILURE', 'Test run failed.', 'danger'],
  ['PARTIAL_SUCCESS', 'Test run completed with partial success.', 'warning'],
] as const)('reports the persisted %s result after the terminal event', async (indicator, message, kind) => {
  const id = '8b8d777b-1234-4321-aaaa-987654321000';
  const request = vi.fn().mockResolvedValueOnce({
    status: 202, data: { executionId: id, _links: { events: { href: '/events' } } },
  }).mockResolvedValueOnce({ data: { indicator } });
  const follow = vi.fn(async function* () {
    yield { kind: 'started' as const, executionId: id };
    yield { kind: 'completed' as const, executionId: id, outcome: 'TEST_COMPLETED' as const,
      testRunId: 1, result: 'https://example.test/result' };
  });
  TestBed.configureTestingModule({ providers: [
    { provide: ApiTransport, useValue: { request } },
    { provide: ExecutionEvents, useValue: { follow } },
  ] });
  const service = TestBed.inject(TestPlanExecution);
  await service.start({ testPlanID: 1 });
  await vi.waitFor(() => expect(service.notices()).toEqual([{ id, message, kind }]));
  expect(request).toHaveBeenLastCalledWith({ href: 'https://example.test/result' });
});

it('reports technical failure from the terminal event', async () => {
  const id = '8b8d777b-1234-4321-aaaa-987654321000';
  TestBed.configureTestingModule({ providers: [
    { provide: ApiTransport, useValue: { request: vi.fn().mockResolvedValue({
      status: 202, data: { executionId: id, _links: { events: { href: '/events' } } },
    }) } },
    { provide: ExecutionEvents, useValue: { follow: async function* () {
      yield { kind: 'failed', executionId: id, outcome: 'TECHNICAL_FAILURE', error: { code: 'TECHNICAL_FAILURE', message: 'failed' } };
    } } },
  ] });
  const service = TestBed.inject(TestPlanExecution);
  await service.start({ testPlanID: 1 });
  await vi.waitFor(() => expect(service.notices()[0].kind).toBe('danger'));
});

import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { ApiTransport } from './api-transport';
import { ContextCreation } from './context-creation';

it('creates a stage through the href already advertised by its collection — request call count equals 1', async () => {
  const request = vi.fn().mockResolvedValue({ data: { id: 5 } });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const service = TestBed.inject(ContextCreation);
  await service.create('/stage-create', ' Test ', ' https://example.test ');
  expect(request.mock.calls.length).toEqual(1);
});

it('creates a stage through the href already advertised by its collection — request mock calls[0][0] equals href /stage-create, method PUT, headers', async () => {
  const request = vi.fn().mockResolvedValue({ data: { id: 5 } });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const service = TestBed.inject(ContextCreation);
  await service.create('/stage-create', ' Test ', ' https://example.test ');
  expect(request.mock.calls[0][0]).toEqual({
    href: '/stage-create',
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ label: 'Test', url: 'https://example.test' }),
  });
});

it('refuses creation when no advertised href is available — failure message equals', async () => {
  const request = vi.fn();
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  let failureMessage: string | undefined;
  try {
    await TestBed.inject(ContextCreation).create('', 'New application');
  } catch (error) {
    if (error instanceof Error) {
      failureMessage = error.message;
    }
  }
  expect(failureMessage).toEqual(expect.stringContaining('required fields'));
});

it('refuses creation when no advertised href is available — request call count is 0', async () => {
  const request = vi.fn();
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });

  try {
    await TestBed.inject(ContextCreation).create('', 'New application');
  } catch (error) {
    if (error instanceof Error) {
    }
  }
  expect(request.mock.calls.length).toBe(0);
});

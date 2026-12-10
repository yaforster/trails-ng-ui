import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { ApiTransport } from './api-transport';
import { ContextCreation } from './context-creation';

it('creates a stage through the href already advertised by its collection', async () => {
  const request = vi.fn().mockResolvedValue({data: {id: 5}});
  TestBed.configureTestingModule({providers: [{provide: ApiTransport, useValue: {request}}]});
  const service = TestBed.inject(ContextCreation);
  await service.create('/stage-create', ' Test ', ' https://example.test ');
  expect({ requestCount: request.mock.calls.length, createRequest: request.mock.calls[0][0] }).toEqual({
    requestCount: 1,
    createRequest: {href: '/stage-create', method: 'PUT',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({label: 'Test', url: 'https://example.test'})},
  });
});

it('refuses creation when no advertised href is available', async () => {
  const request = vi.fn();
  TestBed.configureTestingModule({providers: [{provide: ApiTransport, useValue: {request}}]});
  let failureMessage: string | undefined;
  try {
    await TestBed.inject(ContextCreation).create('', 'New application');
  } catch (error) {
    if (error instanceof Error) {
      failureMessage = error.message;
    }
  }
  expect({ failureMessage, requestCount: request.mock.calls.length })
    .toMatchObject({ failureMessage: expect.stringContaining('required fields'), requestCount: 0 });
});

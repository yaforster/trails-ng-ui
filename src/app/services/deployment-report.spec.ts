import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { ApiTransport } from './api-transport';
import { DeploymentReport } from './deployment-report';

it('submits the version and local date as an ISO timestamp to the advertised link', async () => {
  const request = vi.fn().mockResolvedValue({data: {id: 1}});
  TestBed.configureTestingModule({providers: [{provide: ApiTransport, useValue: {request}}]});
  await TestBed.inject(DeploymentReport).report('/api/deployments', '  v1  ', '2026-03-04T12:30');
  const reportRequest = request.mock.calls[0][0];
  const reportBody = JSON.parse(reportRequest.body);
  expect({ method: reportRequest.method, body: reportBody, requestCount: request.mock.calls.length }).toEqual({
    method: 'PUT',
    body: {version: 'v1', deployedAt: new Date('2026-03-04T12:30').toISOString()},
    requestCount: 1,
  });
});

it('rejects a missing advertised link before issuing a write', async () => {
  const request = vi.fn();
  TestBed.configureTestingModule({providers: [{provide: ApiTransport, useValue: {request}}]});
  let failureMessage: string | undefined;
  try {
    await TestBed.inject(DeploymentReport).report('', 'v1', '2026-03-04T12:30');
  } catch (error) {
    if (error instanceof Error) {
      failureMessage = error.message;
    }
  }
  expect({ failureMessage, requestCount: request.mock.calls.length })
    .toMatchObject({ failureMessage: expect.stringContaining('valid'), requestCount: 0 });
});

it('rejects invalid values before issuing a write', async () => {
  const request = vi.fn();
  TestBed.configureTestingModule({providers: [{provide: ApiTransport, useValue: {request}}]});
  let failureMessage: string | undefined;
  try {
    await TestBed.inject(DeploymentReport).report('/api/deployments', ' ', 'invalid');
  } catch (error) {
    if (error instanceof Error) {
      failureMessage = error.message;
    }
  }
  expect({ failureMessage, requestCount: request.mock.calls.length })
    .toMatchObject({ failureMessage: expect.stringContaining('valid'), requestCount: 0 });
});

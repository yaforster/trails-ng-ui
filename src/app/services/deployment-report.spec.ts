import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { ApiTransport } from './api-transport';
import { DeploymentReport } from './deployment-report';

it('submits the version and local date as an ISO timestamp to the advertised link — report request method equals PUT', async () => {
  const request = vi.fn().mockResolvedValue({ data: { id: 1 } });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  await TestBed.inject(DeploymentReport).report('/api/deployments', '  v1  ', '2026-03-04T12:30');
  const reportRequest = request.mock.calls[0][0];
  JSON.parse(reportRequest.body);
  expect(reportRequest.method).toEqual('PUT');
});

it('submits the version and local date as an ISO timestamp to the advertised link — report body equals version v1, deployed at', async () => {
  const request = vi.fn().mockResolvedValue({ data: { id: 1 } });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  await TestBed.inject(DeploymentReport).report('/api/deployments', '  v1  ', '2026-03-04T12:30');
  const reportRequest = request.mock.calls[0][0];
  const reportBody = JSON.parse(reportRequest.body);
  expect(reportBody).toEqual({
    version: 'v1',
    deployedAt: new Date('2026-03-04T12:30').toISOString(),
  });
});

it('submits the version and local date as an ISO timestamp to the advertised link — request call count equals 1', async () => {
  const request = vi.fn().mockResolvedValue({ data: { id: 1 } });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  await TestBed.inject(DeploymentReport).report('/api/deployments', '  v1  ', '2026-03-04T12:30');
  const reportRequest = request.mock.calls[0][0];
  JSON.parse(reportRequest.body);
  expect(request.mock.calls.length).toEqual(1);
});

it('rejects a missing advertised link before issuing a write — failure message equals', async () => {
  const request = vi.fn();
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  let failureMessage: string | undefined;
  try {
    await TestBed.inject(DeploymentReport).report('', 'v1', '2026-03-04T12:30');
  } catch (error) {
    if (error instanceof Error) {
      failureMessage = error.message;
    }
  }
  expect(failureMessage).toEqual(expect.stringContaining('valid'));
});

it('rejects a missing advertised link before issuing a write — request call count is 0', async () => {
  const request = vi.fn();
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });

  try {
    await TestBed.inject(DeploymentReport).report('', 'v1', '2026-03-04T12:30');
  } catch (error) {
    if (error instanceof Error) {
    }
  }
  expect(request.mock.calls.length).toBe(0);
});

it('rejects invalid values before issuing a write — failure message equals', async () => {
  const request = vi.fn();
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  let failureMessage: string | undefined;
  try {
    await TestBed.inject(DeploymentReport).report('/api/deployments', ' ', 'invalid');
  } catch (error) {
    if (error instanceof Error) {
      failureMessage = error.message;
    }
  }
  expect(failureMessage).toEqual(expect.stringContaining('valid'));
});

it('rejects invalid values before issuing a write — request call count is 0', async () => {
  const request = vi.fn();
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });

  try {
    await TestBed.inject(DeploymentReport).report('/api/deployments', ' ', 'invalid');
  } catch (error) {
    if (error instanceof Error) {
    }
  }
  expect(request.mock.calls.length).toBe(0);
});

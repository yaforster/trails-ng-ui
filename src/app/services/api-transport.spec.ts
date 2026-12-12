import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, expect, it, vi } from 'vitest';
import { ApiFailure, ApiTransport, parseProblem } from './api-transport';
import { LiveAdapter } from './live-adapter';
import { ApiErrorRouter } from './global-exception-handler';
import { trustedServiceLink } from '../shared/util/service-endpoint';

const serviceUrl = 'https://service.example/tenant';

function createTransport(handleBackendResponse = vi.fn()): ApiTransport {
  TestBed.configureTestingModule({
    providers: [{
      provide: LiveAdapter,
      useValue: { available: true, configuration: { service: serviceUrl }, ensureAvailable: async () => true },
    }, { provide: ApiErrorRouter, useValue: { handleBackendResponse } }],
  });
  return TestBed.inject(ApiTransport);
}

it('keeps an expected execution-capacity response in the current workflow', async () => {
  const handleBackendResponse = vi.fn();
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(createProblemResponse(503, 'SERVER')));

  const failure = await captureApiFailure(createTransport(handleBackendResponse).request({
    path: '/api/test', method: 'POST', nonFatalStatuses: [503],
  }));

  expect({kind: failure.kind, status: failure.status, routed: handleBackendResponse.mock.calls.length})
    .toEqual({kind: 'http', status: 503, routed: 0});
});

it('routes unexpected service-unavailable responses to the error page', async () => {
  const handleBackendResponse = vi.fn();
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(createProblemResponse(503, 'SERVER')));

  const failure = await captureApiFailure(createTransport(handleBackendResponse).request({path: '/api/test'}));

  expect({kind: failure.kind, status: failure.status, routed: handleBackendResponse.mock.calls})
    .toEqual({kind: 'http', status: 503, routed: [[503, 'resource']]});
});

it.each([
  [undefined, 0], [404, 1], [500, 1], [401, 0],
] as const)('handles discovery status %s without blocking navigation', async (status, expectedErrorChecks) => {
  const navigateByUrl = vi.fn();
  TestBed.configureTestingModule({providers:[
    {provide:LiveAdapter,useValue:{available:false,configuration:undefined,
      discoveryFailureStatus:status,ensureAvailable:async()=>false}},
    {provide:Router,useValue:{navigateByUrl}},
  ]});

  const failure = await captureApiFailure(TestBed.inject(ApiTransport).request({path:'/api/test'}));

  expect({kind:failure.kind,navigationCount:navigateByUrl.mock.calls.length,
    errorRoute:navigateByUrl.mock.calls[0]?.[0]}).toEqual({kind:'blocked',
    navigationCount:expectedErrorChecks,errorRoute:expectedErrorChecks ? '/error' : undefined});
});

function createProblemResponse(status: number, category: string): Response {
  const body = JSON.stringify({ type: 'about:blank', title: 'Safe error', status, category });
  return new Response(body, {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  });
}

async function captureApiFailure(request: Promise<unknown>): Promise<ApiFailure> {
  try {
    await request;
  } catch (error) {
    if (error instanceof ApiFailure) {
      return error;
    }
    throw error;
  }
  throw new Error('Expected the API request to fail.');
}

afterEach(() => {
  vi.unstubAllGlobals();
  TestBed.resetTestingModule();
});

const requestKinds = [
  { kind: 'json', method: 'GET', response: 'json' },
  { kind: 'blob', method: 'GET', response: 'blob' },
  { kind: 'multipart', method: 'PUT', response: 'json' },
  { kind: 'events', method: 'GET', response: 'json' },
] as const;

const redirectDestinations = [
  'https://service.example/again',
  'https://attacker.example/steal',
];

it.each(requestKinds.flatMap(requestKind => redirectDestinations.map(destination => ({
  ...requestKind,
  destination,
}))))('rejects a $kind redirect to $destination without following it', async testCase => {
  const send = vi.fn().mockResolvedValue(new Response(null, {
    status: 302,
    headers: { Location: testCase.destination },
  }));
  vi.stubGlobal('fetch', send);
  const request = {
    path: '/api/test',
    method: testCase.method,
    response: testCase.response,
  } as const;
  const failure = await captureApiFailure(createTransport().request(request));
  const requestOptions = send.mock.calls[0][1] as RequestInit;

  expect({ failure: failure.kind, status: failure.status, sendCount: send.mock.calls.length,
    redirectMode: requestOptions.redirect }).toEqual({
    failure: 'redirect', status: 302, sendCount: 1, redirectMode: 'manual',
  });
});

it('rejects a foreign advertised link before sending a request', async () => {
  const send = vi.fn();
  vi.stubGlobal('fetch', send);
  const failure = await captureApiFailure(createTransport().request({ href: 'https://attacker.example/steal' }));

  expect({ failure: failure.kind, sendCount: send.mock.calls.length })
    .toEqual({ failure: 'origin', sendCount: 0 });
});

it('omits caller-supplied authorization and cookies from a request', async () => {
  const send = vi.fn().mockResolvedValue(new Response('{"id":12}', {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  }));
  vi.stubGlobal('fetch', send);
  await createTransport().request({
    path: '/api/applications',
    headers: { Authorization: 'Bearer should-not-be-forwarded' },
  });
  const requestOptions = send.mock.calls[0][1] as RequestInit;
  const requestHeaders = new Headers(requestOptions.headers);

  expect({ credentials: requestOptions.credentials, sendsAuthorization: requestHeaders.has('Authorization') })
    .toEqual({ credentials: 'omit', sendsAuthorization: false });
});

it('returns a successful 201 Location as metadata without requesting it', async () => {
  const send = vi.fn().mockResolvedValue(new Response('{"id":12}', {
    status: 201,
    headers: { Location: 'https://other.example/metadata', 'Content-Type': 'application/json' },
  }));
  vi.stubGlobal('fetch', send);
  const response = await createTransport().request<{ id: number }>({
    path: '/api/applications',
    method: 'PUT',
    body: JSON.stringify({ label: 'Safe' }),
    headers: { 'Content-Type': 'application/json' },
  });

  expect({ id: response.data.id, status: response.status, location: response.location, sendCount: send.mock.calls.length })
    .toEqual({ id: 12, status: 201, location: 'https://other.example/metadata', sendCount: 1 });
});

it('returns a downloaded artifact as opaque bytes with its disposition metadata', async () => {
  const send = vi.fn().mockResolvedValue(new Response('bytes', {
    status: 200,
    headers: { 'Content-Type': 'image/png', 'Content-Disposition': 'attachment; filename="capture.png"' },
  }));
  vi.stubGlobal('fetch', send);
  const response = await createTransport().request<Blob>({ path: '/api/artifact', response: 'blob' });

  expect({ bytes: await response.data.text(), disposition: response.contentDisposition })
    .toEqual({ bytes: 'bytes', disposition: 'attachment; filename="capture.png"' });
});

it('sends multipart content without inventing a Content-Type boundary', async () => {
  const send = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', send);
  const upload = new FormData();
  upload.append('file', new Blob(['bytes']), 'capture.png');
  await createTransport().request({ path: '/api/capture', method: 'PUT', body: upload });
  const requestOptions = send.mock.calls[0][1] as RequestInit;
  const requestHeaders = new Headers(requestOptions.headers);

  expect({ sentBody: requestOptions.body === upload, hasContentType: requestHeaders.has('Content-Type') })
    .toEqual({ sentBody: true, hasContentType: false });
});

it('accepts a HATEOAS link on the configured service', () => {
  const advertisedLink = 'https://service.example/api/thing';

  expect(trustedServiceLink(serviceUrl, advertisedLink)).toBe(advertisedLink);
});

it.each([
  'https://attacker.example/api/thing',
  '//attacker.example/api/thing',
])('rejects a HATEOAS link outside the configured service: %s', advertisedLink => {
  expect(() => trustedServiceLink(serviceUrl, advertisedLink)).toThrow();
});

it.each([
  [400, 'PROTOCOL'], [405, 'PROTOCOL'], [415, 'PROTOCOL'], [406, 'PROTOCOL'], [429, 'PROTOCOL'],
  [401, 'ACCESS'], [403, 'ACCESS'], [404, 'NOT_FOUND'], [409, 'CONFLICT'], [500, 'SERVER'],
] as const)('classifies HTTP %i with category %s as a safe API failure', (status, category) => {
  const problem = { type: 'about:blank', title: 'Safe error', status, category };

  expect(parseProblem(problem, status)).toMatchObject({
    kind: 'http', status, category, violations: [],
  });
});

it('preserves correctable validation details from a user-input problem', () => {
  const violations = [
    { code: 'REQUIRED', path: '/label', message: 'Enter a label.' },
    { code: 'DUPLICATE', path: '/action', message: 'Choose another.' },
  ];
  const problem = { type: 'about:blank', title: 'Conflict', status: 409, category: 'USER_INPUT', violations };

  expect(parseProblem(problem, 409)).toMatchObject({ kind: 'http', violations });
});

it.each([
  { body: { type: 'about:blank', title: 'Safe', status: 405, category: 'SERVER' }, status: 405 },
  { body: [{ code: 'REQUIRED', path: '/label', message: 'secret' }], status: 400 },
  { body: { type: 'about:blank', title: 'Bad Request', status: 400, category: 'PROTOCOL',
    violations: [{ code: 'REQUEST_INVALID', path: '/', message: 'Correct the request and try again.' }] }, status: 400 },
])('rejects a malformed problem response with status $status', ({ body, status }) => {
  expect(parseProblem(body, status)).toMatchObject({ kind: 'malformed' });
});

it('accepts the SDK safe root-level user-input path', () => {
  const problem = { type: 'about:blank', title: 'Bad Request', status: 400, category: 'USER_INPUT',
    violations: [{ code: 'REQUEST_INVALID', path: '/', message: 'Correct the request and try again.' }] };

  expect(parseProblem(problem, 400)).toMatchObject({ kind: 'http', violations: [{ path: '/' }] });
});

it('rejects an HTML page masquerading as a JSON response', async () => {
  const send = vi.fn().mockResolvedValue(new Response('<script>secret</script>', {
    headers: { 'Content-Type': 'text/html' },
  }));
  vi.stubGlobal('fetch', send);
  const failure = await captureApiFailure(createTransport().request({ path: '/api/test' }));

  expect({ kind: failure.kind, status: failure.status }).toEqual({ kind: 'malformed', status: 200 });
});

it.each(['image/png', 'image/jpeg', 'image/gif', 'image/bmp', 'image/webp'] as const)(
  'accepts SDK screenshot MIME %s as opaque bytes', async contentType => {
    const send = vi.fn().mockResolvedValue(new Response('image-bytes', {
      headers: { 'Content-Type': contentType },
    }));
    vi.stubGlobal('fetch', send);
    const response = await createTransport().request<Blob>({
      path: '/api/applications/1/stages/2/elements/3/screenshot', response: 'blob',
    });

    expect({ contentType: response.contentType, bytes: await response.data.text() })
      .toEqual({ contentType, bytes: 'image-bytes' });
  },
);

it('downloads a persisted CSV as opaque bytes', async () => {
  const send = vi.fn().mockResolvedValue(new Response('field,value\nid,7\n', {
    headers: { 'Content-Type': 'text/csv;charset=UTF-8', 'Content-Disposition': 'attachment; filename="report.csv"' },
  }));
  vi.stubGlobal('fetch', send);
  const response = await createTransport().request<Blob>({
    path: '/api/testruns/1/2/3/browsers/4/paths/5/artifacts/7', response: 'blob', artifact: true,
  });

  expect(await response.data.text()).toBe('field,value\nid,7\n');
});

it.each(['text/html', 'application/xhtml+xml', 'image/svg+xml', 'application/problem+json', 'application/json'] as const)(
  'rejects %s as a successful persisted binary', async contentType => {
    const send = vi.fn().mockResolvedValue(new Response('private diagnostic', {
      headers: { 'Content-Type': contentType },
    }));
    vi.stubGlobal('fetch', send);
    const failure = await captureApiFailure(createTransport().request({
      path: '/api/artifact', response: 'blob', artifact: true,
    }));

    expect({ kind: failure.kind, status: failure.status }).toEqual({ kind: 'malformed', status: 200 });
  },
);

it('parses a 400 Problem response before treating it as an artifact', async () => {
  const send = vi.fn().mockResolvedValue(createProblemResponse(400, 'PROTOCOL'));
  vi.stubGlobal('fetch', send);
  const failure = await captureApiFailure(createTransport().request({
    path: '/api/artifact', response: 'blob', artifact: true,
  }));

  expect({ kind: failure.kind, status: failure.status, category: failure.category })
    .toEqual({ kind: 'http', status: 400, category: 'PROTOCOL' });
});

it('rejects HTML content disguised as a CSV artifact without exposing bytes', async () => {
  const send = vi.fn().mockResolvedValue(new Response('<!doctype html><script>private-provider-diagnostic</script>', {
    headers: { 'Content-Type': 'text/csv' },
  }));
  vi.stubGlobal('fetch', send);
  const failure = await captureApiFailure(createTransport().request({
    path: '/api/artifact', response: 'blob', artifact: true,
  }));

  expect({ isApiFailure: failure instanceof ApiFailure, kind: failure.kind, status: failure.status,
    exposesPrivateDiagnostic: failure.message.includes('private-provider-diagnostic') })
    .toEqual({ isApiFailure: true, kind: 'malformed', status: 200, exposesPrivateDiagnostic: false });
});

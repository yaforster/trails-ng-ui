import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { ApiTransport } from './api-transport';
import { ElementDetailsService } from './element-details';

it('loads element details and its screenshot through the shared transport — result equals element, screenshot failed', async () => {
  const screenshot = new Blob(['image'], { type: 'image/png' });
  const request = vi
    .fn()
    .mockResolvedValueOnce({
      data: { id: 8, _links: { screenshot: { href: '/api/screenshots/8' } } },
    })
    .mockResolvedValueOnce({ data: screenshot });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const abort = new AbortController();

  const result = await TestBed.inject(ElementDetailsService).load(3, 5, 8, abort.signal);

  request.mock.calls.map(([options]) => options.path ?? options.href);
  request.mock.calls.every(([options]) => options.signal === abort.signal);
  expect(result).toEqual({
    element: { id: 8, _links: { screenshot: { href: '/api/screenshots/8' } } },
    screenshot,
    screenshotFailed: false,
  });
});

it('loads element details and its screenshot through the shared transport — requested resources equals 2 entries', async () => {
  const screenshot = new Blob(['image'], { type: 'image/png' });
  const request = vi
    .fn()
    .mockResolvedValueOnce({
      data: { id: 8, _links: { screenshot: { href: '/api/screenshots/8' } } },
    })
    .mockResolvedValueOnce({ data: screenshot });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const abort = new AbortController();

  await TestBed.inject(ElementDetailsService).load(3, 5, 8, abort.signal);

  const requestedResources = request.mock.calls.map(([options]) => options.path ?? options.href);
  request.mock.calls.every(([options]) => options.signal === abort.signal);
  expect(requestedResources).toEqual([
    '/api/applications/3/stages/5/elements/8?includeRetired=true',
    '/api/screenshots/8',
  ]);
});

it('loads element details and its screenshot through the shared transport — used selected signal equals true', async () => {
  const screenshot = new Blob(['image'], { type: 'image/png' });
  const request = vi
    .fn()
    .mockResolvedValueOnce({
      data: { id: 8, _links: { screenshot: { href: '/api/screenshots/8' } } },
    })
    .mockResolvedValueOnce({ data: screenshot });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const abort = new AbortController();

  await TestBed.inject(ElementDetailsService).load(3, 5, 8, abort.signal);

  request.mock.calls.map(([options]) => options.path ?? options.href);
  const usedSelectedSignal = request.mock.calls.every(
    ([options]) => options.signal === abort.signal,
  );
  expect(usedSelectedSignal).toEqual(true);
});

it('keeps element details when its optional screenshot cannot be loaded', async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce({
      data: { id: 8, _links: { screenshot: { href: '/api/screenshots/8' } } },
    })
    .mockRejectedValueOnce(new Error('Unavailable screenshot'));
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });

  await expect(
    TestBed.inject(ElementDetailsService).load(3, 5, 8, new AbortController().signal),
  ).resolves.toMatchObject({ element: { id: 8 }, screenshotFailed: true });
});

it('rejects a response for a different element ID', async () => {
  const request = vi.fn().mockResolvedValue({ data: { id: 9 } });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });

  await expect(
    TestBed.inject(ElementDetailsService).load(3, 5, 8, new AbortController().signal),
  ).rejects.toThrow('another element');
});

it('updates all element fields using only an advertised update link', async () => {
  const request = vi.fn().mockResolvedValue({ data: { id: 8 } });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const definition = {
    label: 'Name',
    type: 'INPUT',
    locatorType: 'CSS',
    locatorString: '#name',
  } as const;
  await TestBed.inject(ElementDetailsService).update(
    { id: 8, _links: { update: { href: '/element/8', method: 'PUT' } } },
    definition,
  );
  expect(request.mock.calls[0][0]).toEqual({
    href: '/element/8',
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(definition),
  });
});

it('does not update an element without an advertised link — failure message equals', async () => {
  const request = vi.fn();
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  let failureMessage: string | undefined;
  try {
    await TestBed.inject(ElementDetailsService).update(
      { id: 8 },
      {
        label: 'x',
        type: 'TEXT',
        locatorType: 'CSS',
        locatorString: '#x',
      },
    );
  } catch (error) {
    if (error instanceof Error) {
      failureMessage = error.message;
    }
  }
  expect(failureMessage).toEqual(expect.stringContaining('unavailable'));
});

it('does not update an element without an advertised link — request call count is 0', async () => {
  const request = vi.fn();
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });

  try {
    await TestBed.inject(ElementDetailsService).update(
      { id: 8 },
      {
        label: 'x',
        type: 'TEXT',
        locatorType: 'CSS',
        locatorString: '#x',
      },
    );
  } catch (error) {
    if (error instanceof Error) {
    }
  }
  expect(request.mock.calls.length).toBe(0);
});

import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { ApiTransport } from './api-transport';
import { ResultDetailsService } from './result-details';

it('loads all browser pages, paths and action screenshots — action screenshot? size equals 5', async () => {
  const request = vi.fn(
    async ({ path, href }: { path?: string; href?: string; response?: string }) => {
      const url = path ?? href ?? '';
      if (url === '/api/testruns/1/2/3')
        return { data: { id: 3, _links: { testSets: { href: '/sets' } } } };
      if (url.startsWith('/sets?'))
        return {
          data: {
            page: 0,
            totalPages: 1,
            items: [{ id: 4, _links: { paths: { href: '/paths' } } }],
          },
        };
      if (url.startsWith('/paths?'))
        return {
          data: {
            page: 0,
            totalPages: 1,
            items: [{ id: 5, _links: { actionResults: { href: '/actions' } } }],
          },
        };
      if (url === '/actions')
        return {
          data: {
            items: [{ id: 6, resultType: 'SUCCESS', _links: { screenshot: { href: '/shot' } } }],
          },
        };
      if (url === '/shot') return { data: new Blob(['image'], { type: 'image/png' }) };
      throw new Error('Unexpected URL ' + url);
    },
  );
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const result = await TestBed.inject(ResultDetailsService).load(1, 2, 3);
  const actionScreenshot = result.sets[0].paths[0].actions[0].screenshot;

  expect(actionScreenshot?.size).toEqual(5);
});

it('loads all browser pages, paths and action screenshots — screenshot request equals href /shot, response blob', async () => {
  const request = vi.fn(
    async ({ path, href }: { path?: string; href?: string; response?: string }) => {
      const url = path ?? href ?? '';
      if (url === '/api/testruns/1/2/3')
        return { data: { id: 3, _links: { testSets: { href: '/sets' } } } };
      if (url.startsWith('/sets?'))
        return {
          data: {
            page: 0,
            totalPages: 1,
            items: [{ id: 4, _links: { paths: { href: '/paths' } } }],
          },
        };
      if (url.startsWith('/paths?'))
        return {
          data: {
            page: 0,
            totalPages: 1,
            items: [{ id: 5, _links: { actionResults: { href: '/actions' } } }],
          },
        };
      if (url === '/actions')
        return {
          data: {
            items: [{ id: 6, resultType: 'SUCCESS', _links: { screenshot: { href: '/shot' } } }],
          },
        };
      if (url === '/shot') return { data: new Blob(['image'], { type: 'image/png' }) };
      throw new Error('Unexpected URL ' + url);
    },
  );
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  await TestBed.inject(ResultDetailsService).load(1, 2, 3);

  const screenshotRequest = request.mock.calls.find(([options]) => options.href === '/shot')?.[0];
  expect(screenshotRequest).toEqual({ href: '/shot', response: 'blob' });
});

it('does not request a screenshot when the action does not advertise one — result sets[0] paths[0] actions[0] screenshot equals', async () => {
  const request = vi.fn(async ({ path, href }: { path?: string; href?: string }) => {
    const url = path ?? href ?? '';
    if (url === '/api/testruns/1/2/3')
      return { data: { id: 3, _links: { testSets: { href: '/sets' } } } };
    if (url.startsWith('/sets?'))
      return {
        data: { page: 0, totalPages: 1, items: [{ id: 4, _links: { paths: { href: '/paths' } } }] },
      };
    if (url.startsWith('/paths?'))
      return {
        data: {
          page: 0,
          totalPages: 1,
          items: [{ id: 5, _links: { actionResults: { href: '/actions' } } }],
        },
      };
    if (url === '/actions') return { data: { items: [{ id: 6, resultType: 'SUCCESS' }] } };
    throw new Error('Unexpected URL ' + url);
  });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const result = await TestBed.inject(ResultDetailsService).load(1, 2, 3);
  expect(result.sets[0].paths[0].actions[0].screenshot).toEqual(undefined);
});

it('does not request a screenshot when the action does not advertise one — request call count equals 4', async () => {
  const request = vi.fn(async ({ path, href }: { path?: string; href?: string }) => {
    const url = path ?? href ?? '';
    if (url === '/api/testruns/1/2/3')
      return { data: { id: 3, _links: { testSets: { href: '/sets' } } } };
    if (url.startsWith('/sets?'))
      return {
        data: { page: 0, totalPages: 1, items: [{ id: 4, _links: { paths: { href: '/paths' } } }] },
      };
    if (url.startsWith('/paths?'))
      return {
        data: {
          page: 0,
          totalPages: 1,
          items: [{ id: 5, _links: { actionResults: { href: '/actions' } } }],
        },
      };
    if (url === '/actions') return { data: { items: [{ id: 6, resultType: 'SUCCESS' }] } };
    throw new Error('Unexpected URL ' + url);
  });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  await TestBed.inject(ResultDetailsService).load(1, 2, 3);
  expect(request.mock.calls.length).toEqual(4);
});

it('marks an advertised but empty screenshot as unavailable', async () => {
  const request = vi.fn(async ({ path, href }: { path?: string; href?: string }) => {
    const url = path ?? href ?? '';
    if (url === '/api/testruns/1/2/3')
      return { data: { id: 3, _links: { testSets: { href: '/sets' } } } };
    if (url.startsWith('/sets?'))
      return {
        data: { page: 0, totalPages: 1, items: [{ id: 4, _links: { paths: { href: '/paths' } } }] },
      };
    if (url.startsWith('/paths?'))
      return {
        data: {
          page: 0,
          totalPages: 1,
          items: [{ id: 5, _links: { actionResults: { href: '/actions' } } }],
        },
      };
    if (url === '/actions')
      return { data: { items: [{ id: 6, _links: { screenshot: { href: '/shot' } } }] } };
    if (url === '/shot') return { data: new Blob([], { type: 'image/png' }) };
    throw new Error('Unexpected request');
  });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const result = await TestBed.inject(ResultDetailsService).load(1, 2, 3);
  expect(result.sets[0].paths[0].actions[0]).toMatchObject({ screenshotFailed: true });
});

it('requests a PDF through the advertised print link — printed file equals', async () => {
  const pdf = new Blob(['%PDF'], { type: 'application/pdf' });
  const request = vi.fn().mockResolvedValue({ data: pdf, contentType: 'application/pdf' });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const printedFile = await TestBed.inject(ResultDetailsService).print('/print');
  expect(printedFile).toEqual(pdf);
});

it('requests a PDF through the advertised print link — request mock calls[0][0] equals href /print, response blob, headers', async () => {
  const pdf = new Blob(['%PDF'], { type: 'application/pdf' });
  const request = vi.fn().mockResolvedValue({ data: pdf, contentType: 'application/pdf' });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  await TestBed.inject(ResultDetailsService).print('/print');
  expect(request.mock.calls[0][0]).toEqual({
    href: '/print',
    response: 'blob',
    headers: { Accept: 'application/pdf' },
  });
});

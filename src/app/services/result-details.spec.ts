import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { ApiTransport } from './api-transport';
import { ResultDetailsService } from './result-details';

it('loads all browser pages, paths and action screenshots', async () => {
  const request = vi.fn(async ({ path, href }: { path?: string; href?: string; response?: string }) => {
    const url = path ?? href ?? '';
    if (url === '/api/testruns/1/2/3') return { data: { id: 3, _links: { testSets: { href: '/sets' } } } };
    if (url.startsWith('/sets?')) return { data: { page: 0, totalPages: 1, items: [{ id: 4, _links: { paths: { href: '/paths' } } }] } };
    if (url.startsWith('/paths?')) return { data: { page: 0, totalPages: 1, items: [{ id: 5, _links: { actionResults: { href: '/actions' } } }] } };
    if (url === '/actions') return { data: { items: [{ id: 6, resultType: 'SUCCESS', _links: { screenshot: { href: '/shot' } } }] } };
    if (url === '/shot') return { data: new Blob(['image'], { type: 'image/png' }) };
    throw new Error('Unexpected URL ' + url);
  });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const result = await TestBed.inject(ResultDetailsService).load(1, 2, 3);
  expect(result.sets[0].paths[0].actions[0].screenshot?.size).toBe(5);
  expect(request).toHaveBeenCalledWith({ href: '/shot', response: 'blob' });
});

it('does not request a screenshot when the action does not advertise one', async () => {
  const request = vi.fn(async ({ path, href }: { path?: string; href?: string }) => {
    const url = path ?? href ?? '';
    if (url === '/api/testruns/1/2/3') return { data: { id: 3, _links: { testSets: { href: '/sets' } } } };
    if (url.startsWith('/sets?')) return { data: { page: 0, totalPages: 1, items: [{ id: 4, _links: { paths: { href: '/paths' } } }] } };
    if (url.startsWith('/paths?')) return { data: { page: 0, totalPages: 1, items: [{ id: 5, _links: { actionResults: { href: '/actions' } } }] } };
    if (url === '/actions') return { data: { items: [{ id: 6, resultType: 'SUCCESS' }] } };
    throw new Error('Unexpected URL ' + url);
  });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const result = await TestBed.inject(ResultDetailsService).load(1, 2, 3);
  expect(result.sets[0].paths[0].actions[0].screenshot).toBeUndefined();
  expect(request).toHaveBeenCalledTimes(4);
});

it('requests a PDF through the advertised print link', async () => {
  const pdf = new Blob(['%PDF'], { type: 'application/pdf' });
  const request = vi.fn().mockResolvedValue({ data: pdf, contentType: 'application/pdf' });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  await expect(TestBed.inject(ResultDetailsService).print('/print')).resolves.toBe(pdf);
  expect(request).toHaveBeenCalledWith({ href: '/print', response: 'blob', headers: { Accept: 'application/pdf' } });
});

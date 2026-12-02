import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { ApiTransport } from './api-transport';
import { ElementDetailsService } from './element-details';

it('loads element details and its screenshot through the shared transport', async () => {
  const screenshot = new Blob(['image'], { type: 'image/png' });
  const request = vi.fn()
    .mockResolvedValueOnce({ data: { id: 8, _links: { screenshot: { href: '/api/screenshots/8' } } } })
    .mockResolvedValueOnce({ data: screenshot });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const abort = new AbortController();

  const result = await TestBed.inject(ElementDetailsService).load(3, 5, 8, abort.signal);

  expect(result).toEqual({ element: { id: 8, _links: { screenshot: { href: '/api/screenshots/8' } } }, screenshot, screenshotFailed: false });
  expect(request.mock.calls.map(([options]) => options.path ?? options.href)).toEqual([
    '/api/applications/3/stages/5/elements/8?includeRetired=true',
    '/api/screenshots/8',
  ]);
  expect(request.mock.calls.every(([options]) => options.signal === abort.signal)).toBe(true);
});

it('keeps element details when its optional screenshot cannot be loaded', async () => {
  const request = vi.fn()
    .mockResolvedValueOnce({ data: { id: 8, _links: { screenshot: { href: '/api/screenshots/8' } } } })
    .mockRejectedValueOnce(new Error('Unavailable screenshot'));
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });

  await expect(TestBed.inject(ElementDetailsService).load(3, 5, 8, new AbortController().signal))
    .resolves.toMatchObject({ element: { id: 8 }, screenshotFailed: true });
});

it('rejects a response for a different element ID', async () => {
  const request = vi.fn().mockResolvedValue({ data: { id: 9 } });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });

  await expect(TestBed.inject(ElementDetailsService).load(3, 5, 8, new AbortController().signal))
    .rejects.toThrow('another element');
});

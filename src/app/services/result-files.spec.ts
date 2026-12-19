import { TestBed } from '@angular/core/testing';
import { unzipSync } from 'fflate';
import { expect, it, vi } from 'vitest';
import { ApiTransport } from './api-transport';
import { ResultFiles } from './result-files';

it('archives screenshots and all artifact pages without filename collisions — names equals 3 entries', async () => {
  const request = vi
    .fn()
    .mockImplementation(async ({ href, path }: { href?: string; path?: string }) => {
      const url = href ?? path ?? '';
      if (url.includes('?page=0'))
        return { data: { page: 0, totalPages: 2, items: [{ id: 4, filename: '../report.txt' }] } };
      if (url.includes('?page=1'))
        return { data: { page: 1, totalPages: 2, items: [{ id: 5, filename: '../report.txt' }] } };
      return { data: new Blob(['content'], { type: 'text/plain' }) };
    });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const archive = await TestBed.inject(ResultFiles).archive(
    {
      run: { id: 3 },
      sets: [
        {
          data: { id: 4 },
          paths: [
            {
              data: { id: 5 },
              actions: [
                { data: { id: 6 }, screenshot: new Blob(['image'], { type: 'image/png' }) },
              ],
            },
          ],
        },
      ],
    },
    1,
    2,
    3,
  );
  const names = Object.keys(unzipSync(new Uint8Array(await archive.arrayBuffer())));
  expect(names).toEqual([
    'browser-4/path-5/screenshots/action-6.png',
    'browser-4/path-5/artifacts/4-_report.txt',
    'browser-4/path-5/artifacts/5-_report.txt',
  ]);
});

it('archives screenshots and all artifact pages without filename collisions — new setnames size === names length equals true', async () => {
  const request = vi
    .fn()
    .mockImplementation(async ({ href, path }: { href?: string; path?: string }) => {
      const url = href ?? path ?? '';
      if (url.includes('?page=0'))
        return { data: { page: 0, totalPages: 2, items: [{ id: 4, filename: '../report.txt' }] } };
      if (url.includes('?page=1'))
        return { data: { page: 1, totalPages: 2, items: [{ id: 5, filename: '../report.txt' }] } };
      return { data: new Blob(['content'], { type: 'text/plain' }) };
    });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const archive = await TestBed.inject(ResultFiles).archive(
    {
      run: { id: 3 },
      sets: [
        {
          data: { id: 4 },
          paths: [
            {
              data: { id: 5 },
              actions: [
                { data: { id: 6 }, screenshot: new Blob(['image'], { type: 'image/png' }) },
              ],
            },
          ],
        },
      ],
    },
    1,
    2,
    3,
  );
  const names = Object.keys(unzipSync(new Uint8Array(await archive.arrayBuffer())));
  expect(new Set(names).size === names.length).toEqual(true);
});

it('follows advertised artifact self links and preserves empty files — files[\'browser-4/path-5/artifacts/8-empty txt\'] length equals 0', async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce({
      data: {
        page: 0,
        totalPages: 1,
        items: [
          { id: 8, filename: 'empty.txt', _links: { self: { href: '/tenant/api/actual-file' } } },
        ],
      },
    })
    .mockResolvedValueOnce({ data: new Blob([], { type: 'text/plain' }) });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const archive = await TestBed.inject(ResultFiles).archive(
    {
      run: {},
      sets: [
        {
          data: { id: 4 },
          paths: [
            {
              data: {
                id: 5,
                _links: { downloadedFiles: { href: '/tenant/api/artifacts?page=0&size=20' } },
              },
              actions: [],
            },
          ],
        },
      ],
    },
    1,
    2,
    3,
  );
  const files = unzipSync(new Uint8Array(await archive.arrayBuffer()));
  expect(files['browser-4/path-5/artifacts/8-empty.txt'].length).toEqual(0);
});

it('follows advertised artifact self links and preserves empty files — request mock calls[1][0] equals', async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce({
      data: {
        page: 0,
        totalPages: 1,
        items: [
          { id: 8, filename: 'empty.txt', _links: { self: { href: '/tenant/api/actual-file' } } },
        ],
      },
    })
    .mockResolvedValueOnce({ data: new Blob([], { type: 'text/plain' }) });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const archive = await TestBed.inject(ResultFiles).archive(
    {
      run: {},
      sets: [
        {
          data: { id: 4 },
          paths: [
            {
              data: {
                id: 5,
                _links: { downloadedFiles: { href: '/tenant/api/artifacts?page=0&size=20' } },
              },
              actions: [],
            },
          ],
        },
      ],
    },
    1,
    2,
    3,
  );
  unzipSync(new Uint8Array(await archive.arrayBuffer()));
  expect(request.mock.calls[1][0]).toEqual(
    expect.objectContaining({ href: '/tenant/api/actual-file', artifact: true }),
  );
});

it('uses service-relative paths when no artifact links are advertised', async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce({ data: { page: 0, totalPages: 1, items: [{ id: 8 }] } })
    .mockResolvedValueOnce({ data: new Blob(['ok'], { type: 'text/plain' }) });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  await TestBed.inject(ResultFiles).archive(
    { run: {}, sets: [{ data: { id: 4 }, paths: [{ data: { id: 5 }, actions: [] }] }] },
    1,
    2,
    3,
  );
  const requestedPaths = request.mock.calls.map(([options]) => options.path);
  expect(requestedPaths).toEqual([
    '/api/testruns/1/2/3/browsers/4/paths/5/artifacts?page=0&size=100',
    '/api/testruns/1/2/3/browsers/4/paths/5/artifacts/8',
  ]);
});

it('reports a screenshot failure instead of silently creating an incomplete archive — failure message equals', async () => {
  const request = vi.fn();
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  let failureMessage: string | undefined;
  try {
    await TestBed.inject(ResultFiles).archive(
      {
        run: {},
        sets: [
          {
            data: { id: 4 },
            paths: [{ data: { id: 5 }, actions: [{ data: { id: 6 }, screenshotFailed: true }] }],
          },
        ],
      },
      1,
      2,
      3,
    );
  } catch (error) {
    if (error instanceof Error) {
      failureMessage = error.message;
    }
  }
  expect(failureMessage).toEqual(expect.stringContaining('screenshot'));
});

it('reports a screenshot failure instead of silently creating an incomplete archive — request call count is 0', async () => {
  const request = vi.fn();
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });

  try {
    await TestBed.inject(ResultFiles).archive(
      {
        run: {},
        sets: [
          {
            data: { id: 4 },
            paths: [{ data: { id: 5 }, actions: [{ data: { id: 6 }, screenshotFailed: true }] }],
          },
        ],
      },
      1,
      2,
      3,
    );
  } catch (error) {
    if (error instanceof Error) {
    }
  }
  expect(request.mock.calls.length).toBe(0);
});

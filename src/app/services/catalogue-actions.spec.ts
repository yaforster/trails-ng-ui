import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { ApiTransport } from './api-transport';
import { CatalogueActions } from './catalogue-actions';

it('does not send a mutation without an advertised operation — failure message equals', async () => {
  const request = vi.fn();
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  let failure: unknown;
  try {
    await TestBed.inject(CatalogueActions).execute({ id: 1 }, 'retire');
  } catch (error) {
    failure = error;
  }
  let failureMessage: string | undefined;
  if (failure instanceof Error) {
    failureMessage = failure.message;
  }

  expect(failureMessage).toEqual(expect.stringContaining('permission'));
});

it('does not send a mutation without an advertised operation — request call count is 0', async () => {
  const request = vi.fn();
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  let failure: unknown;
  try {
    await TestBed.inject(CatalogueActions).execute({ id: 1 }, 'retire');
  } catch (error) {
    failure = error;
  }

  if (failure instanceof Error) {
  }

  expect(request.mock.calls.length).toBe(0);
});

it('requires a positive server outcome before reporting a retirement as completed', async () => {
  const request = vi.fn().mockResolvedValue({ data: { deletionResult: false } });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  let failureMessage: string | undefined;
  try {
    await TestBed.inject(CatalogueActions).execute(
      {
        id: 1,
        _links: {
          delete: { href: '/api/resource/1' },
        },
      },
      'retire',
    );
  } catch (error) {
    if (error instanceof Error) {
      failureMessage = error.message;
    }
  }

  expect(failureMessage).toContain('could not complete');
});

it('uses the advertised restore link and POST method', async () => {
  const request = vi.fn().mockResolvedValue({ data: { deletionResult: true } });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  await TestBed.inject(CatalogueActions).execute(
    {
      id: 1,
      _links: {
        restore: { href: '/api/resource/1/restore' },
      },
    },
    'restore',
  );
  expect(request.mock.calls[0][0]).toEqual({ href: '/api/resource/1/restore', method: 'POST' });
});

it('binds target stage without losing an existing operation query', async () => {
  const request = vi.fn().mockResolvedValue({ status: 201, data: { id: 3 } });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  await TestBed.inject(CatalogueActions).execute(
    {
      id: 1,
      _links: {
        promote: { href: '/api/resource/1/promote?includeRetired=true' },
      },
    },
    'transport',
    9,
  );
  expect(request.mock.calls[0][0]).toEqual({
    href: '/api/resource/1/promote?includeRetired=true&targetStageId=9',
    method: 'POST',
  });
});

it('does not report a transport as successful without a created record', async () => {
  const request = vi.fn().mockResolvedValue({ status: 200, data: { id: 3 } });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  await expect(
    TestBed.inject(CatalogueActions).execute(
      {
        id: 1,
        _links: {
          promote: { href: '/api/resource/1/promote' },
        },
      },
      'transport',
      9,
    ),
  ).rejects.toThrow('did not confirm');
});

it('rejects invalid target IDs before sending the transport — failure message equals', async () => {
  const request = vi.fn();
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  let failureMessage: string | undefined;
  try {
    await TestBed.inject(CatalogueActions).execute(
      {
        id: 1,
        _links: {
          promote: { href: '/api/resource/1/promote' },
        },
      },
      'transport',
      -1,
    );
  } catch (error) {
    if (error instanceof Error) {
      failureMessage = error.message;
    }
  }
  expect(failureMessage).toEqual(expect.stringContaining('Select a target'));
});

it('rejects invalid target IDs before sending the transport — request call count is 0', async () => {
  const request = vi.fn();
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });

  try {
    await TestBed.inject(CatalogueActions).execute(
      {
        id: 1,
        _links: {
          promote: { href: '/api/resource/1/promote' },
        },
      },
      'transport',
      -1,
    );
  } catch (error) {
    if (error instanceof Error) {
    }
  }
  expect(request.mock.calls.length).toBe(0);
});

it('discovers promotion on the resource when the collection only advertises self — prepared links? [\'promote\']? href equals /api/resource/1/promote', async () => {
  const record = { id: 1, _links: { self: { href: '/api/resource/1' } } };
  const request = vi
    .fn()
    .mockResolvedValue({
      data: { id: 1, _links: { promote: { href: '/api/resource/1/promote' } } },
    });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const prepared = await TestBed.inject(CatalogueActions).prepare(record, 'transport');
  expect(prepared._links?.['promote']?.href).toEqual('/api/resource/1/promote');
});

it('discovers promotion on the resource when the collection only advertises self — request mock calls[0][0] equals href /api/resource/1', async () => {
  const record = { id: 1, _links: { self: { href: '/api/resource/1' } } };
  const request = vi
    .fn()
    .mockResolvedValue({
      data: { id: 1, _links: { promote: { href: '/api/resource/1/promote' } } },
    });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  await TestBed.inject(CatalogueActions).prepare(record, 'transport');
  expect(request.mock.calls[0][0]).toEqual({ href: '/api/resource/1' });
});

it('rejects an advertised method inconsistent with the operation contract — failure message equals', async () => {
  const request = vi.fn();
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  let failureMessage: string | undefined;
  try {
    await TestBed.inject(CatalogueActions).execute(
      {
        id: 1,
        _links: {
          delete: { href: '/api/resource/1', method: 'PUT' },
        },
      },
      'retire',
    );
  } catch (error) {
    if (error instanceof Error) {
      failureMessage = error.message;
    }
  }
  expect(failureMessage).toEqual(expect.stringContaining('unsupported operation method'));
});

it('rejects an advertised method inconsistent with the operation contract — request call count is 0', async () => {
  const request = vi.fn();
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });

  try {
    await TestBed.inject(CatalogueActions).execute(
      {
        id: 1,
        _links: {
          delete: { href: '/api/resource/1', method: 'PUT' },
        },
      },
      'retire',
    );
  } catch (error) {
    if (error instanceof Error) {
    }
  }
  expect(request.mock.calls.length).toBe(0);
});

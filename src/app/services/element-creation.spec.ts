import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import type { ElementDefinition } from '../generated/hateoas/types.gen';
import { ApiTransport } from './api-transport';
import { ElementCreation } from './element-creation';

it('reads element creation from the selected collection page — creation link equals /tenant/elements', async () => {
  const request = vi.fn().mockResolvedValue({
    data: {
      items: [],
      totalPages: 0,
      _links: { create: { href: '/tenant/elements', method: 'PUT' } },
    },
  });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });

  const creationLink = await TestBed.inject(ElementCreation).creationLink(
    3,
    8,
    new AbortController().signal,
  );

  expect(creationLink).toEqual('/tenant/elements');
});

it('reads element creation from the selected collection page — collection request equals path the expected message, signal', async () => {
  const request = vi.fn().mockResolvedValue({
    data: {
      items: [],
      totalPages: 0,
      _links: { create: { href: '/tenant/elements', method: 'PUT' } },
    },
  });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });

  await TestBed.inject(ElementCreation).creationLink(3, 8, new AbortController().signal);
  const collectionRequest = request.mock.calls[0][0];

  expect(collectionRequest).toEqual({
    path: '/api/applications/3/stages/8/elements?page=0&size=1&includeRetired=true',
    signal: expect.any(AbortSignal),
  });
});

it('rejects a collection that does not advertise an element create operation', async () => {
  const request = vi.fn().mockResolvedValue({
    data: {
      items: [],
      totalPages: 0,
      _links: { create: { href: '/elements', method: 'GET' } },
    },
  });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  await expect(
    TestBed.inject(ElementCreation).creationLink(3, 8, new AbortController().signal),
  ).rejects.toThrow('unavailable');
});

it('creates an element through the advertised collection link — created element equals id 21', async () => {
  const definition: ElementDefinition = {
    type: 'BUTTON',
    locatorType: 'CSS',
    locatorString: '#save',
    label: 'Save',
  };
  const request = vi.fn().mockResolvedValue({ data: { id: 21 } });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });

  const createdElement = await TestBed.inject(ElementCreation).create(
    '/tenant/elements',
    definition,
  );

  expect(createdElement).toEqual({ id: 21 });
});

it('creates an element through the advertised collection link — request mock calls[0][0] equals href /tenant/elements, method PUT, headers', async () => {
  const definition: ElementDefinition = {
    type: 'BUTTON',
    locatorType: 'CSS',
    locatorString: '#save',
    label: 'Save',
  };
  const request = vi.fn().mockResolvedValue({ data: { id: 21 } });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });

  await TestBed.inject(ElementCreation).create('/tenant/elements', definition);

  expect(request.mock.calls[0][0]).toEqual({
    href: '/tenant/elements',
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(definition),
  });
});

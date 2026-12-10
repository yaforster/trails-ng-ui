import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { ApiTransport } from './api-transport';
import { DataManagement } from './data-management';

it('loads every page of an application catalogue through the shared transport', async () => {
  const request = vi.fn()
    .mockResolvedValueOnce({ data: { items: [{ id: 1 }], totalPages: 2 } })
    .mockResolvedValueOnce({ data: { items: [{ id: 2 }], totalPages: 2 } });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });

  const records = await TestBed.inject(DataManagement).applications();
  const requestedPages = request.mock.calls.map(([options]) => options.path);

  expect({ records, requestedPages }).toEqual({ records: [{ id: 1 }, { id: 2 }], requestedPages: [
    '/api/applications?page=0&size=100&includeRetired=true',
    '/api/applications?page=1&size=100&includeRetired=true',
  ] });
});

it('includes the retired-record query only for catalogues that expose retired records', async () => {
  const request = vi.fn().mockResolvedValue({ data: { items: [], totalPages: 0 } });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });

  const dataManagement = TestBed.inject(DataManagement);
  const elements = await dataManagement.elements(4, 9);
  const deployments = await dataManagement.deployments(4, 9);
  const requestedPages = request.mock.calls.map(([options]) => options.path);

  expect({ elements, deployments, requestedPages }).toEqual({
    elements: [],
    deployments: { records: [], creationHref: null },
    requestedPages: [
    '/api/applications/4/stages/9/elements?page=0&size=100&includeRetired=true',
    '/api/applications/4/stages/9/deployments?page=0&size=100',
    ],
  });
});

it.each([
  { method: 'PUT', creationHref: '/api/deployments' },
  { method: 'GET', creationHref: null },
])('uses a deployment link only when the advertised method is PUT ($method)', async ({ method, creationHref }) => {
  const request = vi.fn().mockResolvedValue({data: {
    items: [{id: 4}], totalPages: 1, _links: {create: {href: '/api/deployments', method}},
  }});
  TestBed.configureTestingModule({providers: [{provide: ApiTransport, useValue: {request}}]});

  const data = TestBed.inject(DataManagement);
  const deploymentCatalogue = await data.deployments(1, 2);

  expect(deploymentCatalogue).toEqual({ records: [{id: 4}], creationHref });
});

it('retains creation links for the application and stage collections', async () => {
  const request = vi.fn()
    .mockResolvedValueOnce({data: {items: [{id: 1}], totalPages: 1, _links: {create: {href: '/applications', method: 'PUT'}}}})
    .mockResolvedValueOnce({data: {items: [{id: 2}], totalPages: 1, _links: {create: {href: '/stages', method: 'PUT'}}}});
  TestBed.configureTestingModule({providers: [{provide: ApiTransport, useValue: {request}}]});
  const data = TestBed.inject(DataManagement);

  const applicationCatalogue = await data.applicationCatalogue();
  const stageCatalogue = await data.stageCatalogue(1);

  expect({ applicationCatalogue, stageCatalogue }).toEqual({
    applicationCatalogue: {records: [{id: 1}], creationHref: '/applications'},
    stageCatalogue: {records: [{id: 2}], creationHref: '/stages'},
  });
});

it('rejects malformed or inconsistent page metadata', async () => {
  const request = vi.fn().mockResolvedValue({ data: { items: [{ id: 1 }], totalPages: 0 } });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });

  await expect(TestBed.inject(DataManagement).applications()).rejects.toThrow('invalid catalogue page');
});

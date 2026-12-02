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

  expect(records).toEqual([{ id: 1 }, { id: 2 }]);
  expect(request.mock.calls.map(([options]) => options.path)).toEqual([
    '/api/applications?page=0&size=100',
    '/api/applications?page=1&size=100',
  ]);
});

it('includes the retired-record query only for catalogues that expose retired records', async () => {
  const request = vi.fn().mockResolvedValue({ data: { items: [], totalPages: 0 } });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });

  await TestBed.inject(DataManagement).elements(4, 9);
  await TestBed.inject(DataManagement).deployments(4, 9);

  expect(request.mock.calls.map(([options]) => options.path)).toEqual([
    '/api/applications/4/stages/9/elements?page=0&size=100&includeRetired=true',
    '/api/applications/4/stages/9/deployments?page=0&size=100',
  ]);
});

it('rejects malformed or inconsistent page metadata', async () => {
  const request = vi.fn().mockResolvedValue({ data: { items: [{ id: 1 }], totalPages: 0 } });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });

  await expect(TestBed.inject(DataManagement).applications()).rejects.toThrow('invalid catalogue page');
});

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import { DataManagement } from './data-management';

it('loads stages after the application list request has completed', async () => {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  const catalogue = TestBed.inject(DataManagement);
  const http = TestBed.inject(HttpTestingController);

  const applications = TestBed.runInInjectionContext(() => catalogue.applications());
  await new Promise(resolve => setTimeout(resolve, 0));
  http.expectOne(request => request.url.endsWith('/api/applications?page=0&size=100'))
    .flush({ items: [{ id: 202 }], totalPages: 1 });
  await expect(applications).resolves.toEqual([{ id: 202 }]);

  const stages = catalogue.stages(202);
  const result = expect(stages).resolves.toEqual([{ id: 7 }]);
  await new Promise(resolve => setTimeout(resolve, 0));
  http.expectOne(request => request.url.endsWith('/api/applications/202/stages?page=0&size=100'))
    .flush({ items: [{ id: 7 }], totalPages: 1 });
  await result;
  http.verify();
});

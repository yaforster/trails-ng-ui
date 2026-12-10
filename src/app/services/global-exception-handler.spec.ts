import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, expect, it, vi } from 'vitest';
import { ApiErrorRouter } from './global-exception-handler';

afterEach(() => TestBed.resetTestingModule());

it.each([
  [404, 'capabilities', true],
  [500, 'resource', true],
  [503, 'capabilities', true],
  [404, 'resource', false],
  [401, 'resource', false],
  [409, 'resource', false],
  [500, 'capabilities', true],
] as const)('routes backend status %s at %s to error=%s', async (status, endpoint, shouldNavigate) => {
  const navigateByUrl = vi.fn().mockResolvedValue(true);
  TestBed.configureTestingModule({providers:[{provide:Router,useValue:{navigateByUrl}}]});
  await TestBed.inject(ApiErrorRouter).handleBackendResponse(status, endpoint);
  expect(navigateByUrl).toHaveBeenCalledTimes(shouldNavigate ? 1 : 0);
  if (shouldNavigate) expect(navigateByUrl).toHaveBeenCalledExactlyOnceWith('/error');
});

import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, expect, it, vi } from 'vitest';
import { ApiErrorRouter } from './global-exception-handler';
import { ApiFailure } from './api-transport';
import { AccessSessionError } from './auth-session';

afterEach(() => TestBed.resetTestingModule());

it.each([
  [new AccessSessionError(),'/login'],
  [new ApiFailure('http',401,'ACCESS'),'/login'],
  [new ApiFailure('http',403,'ACCESS'),'/error?kind=denied'],
  [new ApiFailure('http',404,'NOT_FOUND'),'/error'],
  [new ApiFailure('http',409,'CONFLICT'),'/error'],
  [new ApiFailure('http',405,'PROTOCOL'),'/error'],
  [new ApiFailure('http',415,'PROTOCOL'),'/error'],
  [new ApiFailure('http',406,'PROTOCOL'),'/error'],
  [new ApiFailure('http',500,'SERVER'),'/error'],
  [new ApiFailure('malformed'),'/error'],
  [new ApiFailure('network'),'/error'],
  [new ApiFailure('origin'),'/error'],
] as const)('routes %s to sanitized %s',async (failure,route) => {
  const navigateByUrl = vi.fn().mockResolvedValue(true);
  TestBed.configureTestingModule({providers:[{provide:Router,useValue:{navigateByUrl}}]});
  await TestBed.inject(ApiErrorRouter).handle(failure);
  expect(navigateByUrl).toHaveBeenCalledExactlyOnceWith(route);
  expect(JSON.stringify(navigateByUrl.mock.calls)).not.toContain('secret');
});

it('keeps correctable 400/409 field and button violations available without navigating', async () => {
  const navigateByUrl = vi.fn();
  TestBed.configureTestingModule({providers:[{provide:Router,useValue:{navigateByUrl}}]});
  for (const status of [400,409]) {
    const failure = new ApiFailure('http',status,'USER_INPUT',[
      {code:'REQUIRED',path:'/label',message:'Enter a label.'},
      {code:'DUPLICATE',path:'/submit',message:'Choose another.'},
    ]);
    await TestBed.inject(ApiErrorRouter).handle(failure);
    expect(failure.violations).toHaveLength(2);
  }
  expect(navigateByUrl).not.toHaveBeenCalled();
});

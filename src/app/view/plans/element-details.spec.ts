import { HttpClient, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ClrPopoverService } from '@clr/angular/popover/common';
import { expect, it, vi } from 'vitest';
import { client } from '../../generated/hateoas/client.gen';
import { ElementDetails } from './element-details';

it('can reopen after Clarity dismisses the popover', () => {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  const fixture = TestBed.createComponent(ElementDetails);
  fixture.componentRef.setInput('applicationId', 1);
  fixture.componentRef.setInput('stageId', 2);
  fixture.componentRef.setInput('elementId', 3);
  const component = fixture.componentInstance;
  const popover = fixture.debugElement.injector.get(ClrPopoverService);
  vi.spyOn(component, 'show').mockImplementation(async () => { component.open.set(true); });

  void component.show();
  popover.open = true;
  popover.open = false;
  expect(component.open()).toBe(false);
  void component.show();
  expect(component.open()).toBe(true);
});

it('opens again after the view button toggles the popover closed', async () => {
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  const fixture = TestBed.createComponent(ElementDetails);
  fixture.componentRef.setInput('applicationId', 1);
  fixture.componentRef.setInput('stageId', 2);
  fixture.componentRef.setInput('elementId', 3);
  const component = fixture.componentInstance;

  client.setConfig({ httpClient: TestBed.inject(HttpClient), baseUrl: 'http://localhost:8082' });
  const http = TestBed.inject(HttpTestingController);
  const first = component.show();
  await vi.waitFor(() => http.expectOne(request => request.url.includes('/elements/3')).flush({ id: 3 }));
  await first;
  expect(component.open()).toBe(true);
  await component.show();
  expect(component.open()).toBe(false);
  const reopened = component.show();
  await vi.waitFor(() => http.expectOne(request => request.url.includes('/elements/3')).flush({ id: 3 }));
  await reopened;
  expect(component.open()).toBe(true);
  http.verify();
});

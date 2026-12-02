import { TestBed } from '@angular/core/testing';
import { ClrPopoverService } from '@clr/angular/popover/common';
import { expect, it, vi } from 'vitest';
import { ElementDetailsService } from '../../services/element-details';
import { ElementDetails } from './element-details';

const loadedElement = { element: { id: 3 }, screenshotFailed: false };

it('can reopen after Clarity dismisses the popover', () => {
  TestBed.configureTestingModule({ providers: [
    { provide: ElementDetailsService, useValue: { load: vi.fn().mockResolvedValue(loadedElement) } },
  ] });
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

it('loads the selected element each time the view button reopens the popover', async () => {
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
  const load = vi.fn().mockResolvedValue(loadedElement);
  TestBed.configureTestingModule({ providers: [{ provide: ElementDetailsService, useValue: { load } }] });
  const fixture = TestBed.createComponent(ElementDetails);
  fixture.componentRef.setInput('applicationId', 1);
  fixture.componentRef.setInput('stageId', 2);
  fixture.componentRef.setInput('elementId', 3);
  const component = fixture.componentInstance;

  await component.show();
  expect(component.open()).toBe(true);
  await component.show();
  expect(component.open()).toBe(false);
  await component.show();

  expect(component.open()).toBe(true);
  expect(load).toHaveBeenCalledTimes(2);
  expect(load).toHaveBeenCalledWith(1, 2, 3, expect.any(AbortSignal));
});

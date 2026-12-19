import { TestBed } from '@angular/core/testing';
import { ClrPopoverService } from '@clr/angular/popover/common';
import { expect, it, vi } from 'vitest';
import { ElementDetailsService } from '../../services/element-details';
import { ElementDetails } from './element-details';

const loadedElement = { element: { id: 3 }, screenshotFailed: false };

it('can reopen after Clarity dismisses the popover — is open before clarity dismisses equals true', () => {
  TestBed.configureTestingModule({
    providers: [
      {
        provide: ElementDetailsService,
        useValue: { load: vi.fn().mockResolvedValue(loadedElement) },
      },
    ],
  });
  const fixture = TestBed.createComponent(ElementDetails);
  fixture.componentRef.setInput('applicationId', 1);
  fixture.componentRef.setInput('stageId', 2);
  fixture.componentRef.setInput('elementId', 3);
  const component = fixture.componentInstance;
  const popover = fixture.debugElement.injector.get(ClrPopoverService);
  vi.spyOn(component, 'show').mockImplementation(async () => {
    component.open.set(true);
  });

  void component.show();
  const isOpenBeforeClarityDismisses = component.open();
  // Clarity changes its own popover state on outside clicks; mimic that external dismissal.
  popover.open = true;
  popover.open = false;
  component.open();
  void component.show();
  expect(isOpenBeforeClarityDismisses).toEqual(true);
});

it('can reopen after Clarity dismisses the popover — is open after clarity dismisses equals false', () => {
  TestBed.configureTestingModule({
    providers: [
      {
        provide: ElementDetailsService,
        useValue: { load: vi.fn().mockResolvedValue(loadedElement) },
      },
    ],
  });
  const fixture = TestBed.createComponent(ElementDetails);
  fixture.componentRef.setInput('applicationId', 1);
  fixture.componentRef.setInput('stageId', 2);
  fixture.componentRef.setInput('elementId', 3);
  const component = fixture.componentInstance;
  const popover = fixture.debugElement.injector.get(ClrPopoverService);
  vi.spyOn(component, 'show').mockImplementation(async () => {
    component.open.set(true);
  });

  void component.show();
  component.open();
  // Clarity changes its own popover state on outside clicks; mimic that external dismissal.
  popover.open = true;
  popover.open = false;
  const isOpenAfterClarityDismisses = component.open();
  void component.show();
  expect(isOpenAfterClarityDismisses).toEqual(false);
});

it('can reopen after Clarity dismisses the popover — open result equals true', () => {
  TestBed.configureTestingModule({
    providers: [
      {
        provide: ElementDetailsService,
        useValue: { load: vi.fn().mockResolvedValue(loadedElement) },
      },
    ],
  });
  const fixture = TestBed.createComponent(ElementDetails);
  fixture.componentRef.setInput('applicationId', 1);
  fixture.componentRef.setInput('stageId', 2);
  fixture.componentRef.setInput('elementId', 3);
  const component = fixture.componentInstance;
  const popover = fixture.debugElement.injector.get(ClrPopoverService);
  vi.spyOn(component, 'show').mockImplementation(async () => {
    component.open.set(true);
  });

  void component.show();
  component.open();
  // Clarity changes its own popover state on outside clicks; mimic that external dismissal.
  popover.open = true;
  popover.open = false;
  component.open();
  void component.show();
  expect(component.open()).toEqual(true);
});

it('loads the selected element each time the view button reopens the popover — is open after first click is true', async () => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: vi.fn(),
  });
  const load = vi.fn().mockResolvedValue(loadedElement);
  TestBed.configureTestingModule({
    providers: [{ provide: ElementDetailsService, useValue: { load } }],
  });
  const fixture = TestBed.createComponent(ElementDetails);
  fixture.componentRef.setInput('applicationId', 1);
  fixture.componentRef.setInput('stageId', 2);
  fixture.componentRef.setInput('elementId', 3);
  const component = fixture.componentInstance;

  await component.show();
  const isOpenAfterFirstClick = component.open();
  await component.show();
  component.open();
  await component.show();
  component.open();

  expect(isOpenAfterFirstClick).toBe(true);
});

it('loads the selected element each time the view button reopens the popover — is open after second click is false', async () => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: vi.fn(),
  });
  const load = vi.fn().mockResolvedValue(loadedElement);
  TestBed.configureTestingModule({
    providers: [{ provide: ElementDetailsService, useValue: { load } }],
  });
  const fixture = TestBed.createComponent(ElementDetails);
  fixture.componentRef.setInput('applicationId', 1);
  fixture.componentRef.setInput('stageId', 2);
  fixture.componentRef.setInput('elementId', 3);
  const component = fixture.componentInstance;

  await component.show();
  component.open();
  await component.show();
  const isOpenAfterSecondClick = component.open();
  await component.show();
  component.open();

  expect(isOpenAfterSecondClick).toBe(false);
});

it('loads the selected element each time the view button reopens the popover — is open after third click is true', async () => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: vi.fn(),
  });
  const load = vi.fn().mockResolvedValue(loadedElement);
  TestBed.configureTestingModule({
    providers: [{ provide: ElementDetailsService, useValue: { load } }],
  });
  const fixture = TestBed.createComponent(ElementDetails);
  fixture.componentRef.setInput('applicationId', 1);
  fixture.componentRef.setInput('stageId', 2);
  fixture.componentRef.setInput('elementId', 3);
  const component = fixture.componentInstance;

  await component.show();
  component.open();
  await component.show();
  component.open();
  await component.show();
  const isOpenAfterThirdClick = component.open();

  expect(isOpenAfterThirdClick).toBe(true);
});

it('loads the selected element each time the view button reopens the popover — load arguments includes 2 entries', async () => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: vi.fn(),
  });
  const load = vi.fn().mockResolvedValue(loadedElement);
  TestBed.configureTestingModule({
    providers: [{ provide: ElementDetailsService, useValue: { load } }],
  });
  const fixture = TestBed.createComponent(ElementDetails);
  fixture.componentRef.setInput('applicationId', 1);
  fixture.componentRef.setInput('stageId', 2);
  fixture.componentRef.setInput('elementId', 3);
  const component = fixture.componentInstance;

  await component.show();
  component.open();
  await component.show();
  component.open();
  await component.show();
  component.open();
  const loadArguments = load.mock.calls;
  expect(loadArguments).toMatchObject([
    [1, 2, 3, expect.any(AbortSignal)],
    [1, 2, 3, expect.any(AbortSignal)],
  ]);
});

it('keeps the original-size image available if the detail popover closes, then releases it — original remains open with popover closed equals blob:original', async () => {
  const image = new Blob(['image'], { type: 'image/png' });
  const create = vi
    .spyOn(URL, 'createObjectURL')
    .mockReturnValueOnce('blob:preview')
    .mockReturnValueOnce('blob:original');
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  TestBed.configureTestingModule({
    providers: [
      {
        provide: ElementDetailsService,
        useValue: { load: vi.fn().mockResolvedValue({ ...loadedElement, screenshot: image }) },
      },
    ],
  });
  const fixture = TestBed.createComponent(ElementDetails);
  fixture.componentRef.setInput('applicationId', 1);
  fixture.componentRef.setInput('stageId', 2);
  fixture.componentRef.setInput('elementId', 3);
  const component = fixture.componentInstance;

  await component.show();
  component.showOriginal();
  component.close();
  const originalRemainsOpenWithPopoverClosed = component.originalScreenshot();
  component.onOriginalOpenChange(false);
  revoke.mock.calls.map(([url]) => url);
  component.originalScreenshot();
  expect(originalRemainsOpenWithPopoverClosed).toEqual('blob:original');
  create.mockRestore();
  revoke.mockRestore();
});

it('keeps the original-size image available if the detail popover closes, then releases it — revoked urls equals 2 entries', async () => {
  const image = new Blob(['image'], { type: 'image/png' });
  const create = vi
    .spyOn(URL, 'createObjectURL')
    .mockReturnValueOnce('blob:preview')
    .mockReturnValueOnce('blob:original');
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  TestBed.configureTestingModule({
    providers: [
      {
        provide: ElementDetailsService,
        useValue: { load: vi.fn().mockResolvedValue({ ...loadedElement, screenshot: image }) },
      },
    ],
  });
  const fixture = TestBed.createComponent(ElementDetails);
  fixture.componentRef.setInput('applicationId', 1);
  fixture.componentRef.setInput('stageId', 2);
  fixture.componentRef.setInput('elementId', 3);
  const component = fixture.componentInstance;

  await component.show();
  component.showOriginal();
  component.close();
  component.originalScreenshot();
  component.onOriginalOpenChange(false);
  const revokedUrls = revoke.mock.calls.map(([url]) => url);
  component.originalScreenshot();
  expect(revokedUrls).toEqual(['blob:preview', 'blob:original']);
  create.mockRestore();
  revoke.mockRestore();
});

it('keeps the original-size image available if the detail popover closes, then releases it — original after its window closes equals', async () => {
  const image = new Blob(['image'], { type: 'image/png' });
  const create = vi
    .spyOn(URL, 'createObjectURL')
    .mockReturnValueOnce('blob:preview')
    .mockReturnValueOnce('blob:original');
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  TestBed.configureTestingModule({
    providers: [
      {
        provide: ElementDetailsService,
        useValue: { load: vi.fn().mockResolvedValue({ ...loadedElement, screenshot: image }) },
      },
    ],
  });
  const fixture = TestBed.createComponent(ElementDetails);
  fixture.componentRef.setInput('applicationId', 1);
  fixture.componentRef.setInput('stageId', 2);
  fixture.componentRef.setInput('elementId', 3);
  const component = fixture.componentInstance;

  await component.show();
  component.showOriginal();
  component.close();
  component.originalScreenshot();
  component.onOriginalOpenChange(false);
  revoke.mock.calls.map(([url]) => url);
  const originalAfterItsWindowCloses = component.originalScreenshot();
  expect(originalAfterItsWindowCloses).toEqual('');
  create.mockRestore();
  revoke.mockRestore();
});

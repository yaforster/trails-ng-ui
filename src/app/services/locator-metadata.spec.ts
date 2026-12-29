import { TestBed } from '@angular/core/testing';
import { CapabilityName, LocatorType } from '../generated/hateoas/types.gen';
import { LiveAdapter } from './live-adapter';
import { LocatorMetadata } from './locator-metadata';

describe('LocatorMetadata', () => {
  const live = { capabilities: [] as LiveAdapter['capabilities'] };

  beforeEach(() => {
    live.capabilities = [];
    TestBed.configureTestingModule({ providers: [{ provide: LiveAdapter, useValue: live }] });
  });

  it('uses the locator types advertised by the backend', () => {
    live.capabilities = [{
      name: CapabilityName.LOCATOR_TYPES,
      value: 'CSS,VISIBLE_TEXT,UNKNOWN',
      description: 'Supported locator types'
    }];
    expect(TestBed.inject(LocatorMetadata).types()).toEqual([LocatorType.CSS, LocatorType.VISIBLE_TEXT]);
  });

  it('does not invent types when metadata is missing', () => {
    expect(TestBed.inject(LocatorMetadata).types()).toEqual([]);
  });
});

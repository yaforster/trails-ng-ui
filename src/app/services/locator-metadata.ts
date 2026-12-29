import { inject, Injectable } from '@angular/core';
import { CapabilityName, LocatorType } from '../generated/hateoas/types.gen';
import { LiveAdapter } from './live-adapter';

@Injectable({ providedIn: 'root' })
export class LocatorMetadata {
  private readonly live = inject(LiveAdapter);

  types(): LocatorType[] {
    const value = this.live.capabilities.find(item => item.name === CapabilityName.LOCATOR_TYPES)?.value;
    if (!value) return [];
    return value.split(',').filter((item): item is LocatorType =>
      Object.values(LocatorType).includes(item as LocatorType));
  }
}

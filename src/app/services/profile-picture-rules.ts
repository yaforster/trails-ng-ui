import { inject, Injectable, signal } from '@angular/core';
import { CapabilityName, type Capability } from '../generated/hateoas/types.gen';
import { ApiTransport } from './api-transport';

export class ProfilePictureValidationError extends Error {}

@Injectable({providedIn: 'root'})
export class ProfilePictureRules {
  private readonly api = inject(ApiTransport);
  private formats: string[] = [];
  private maxBytes?: number;
  private loading?: Promise<void>;
  readonly accept = signal('');

  load(): Promise<void> {
    if (!this.loading) {
      const request = this.readRules();
      this.loading = request;
      void request.catch(() => { if (this.loading === request) this.loading = undefined; });
    }
    return this.loading;
  }

  async validate(file: File): Promise<void> {
    try { await this.load(); }
    catch { throw new ProfilePictureValidationError('Profile picture upload rules are unavailable. Please try again.'); }
    if (!file.size) throw new ProfilePictureValidationError('Choose a non-empty profile picture.');
    if (this.maxBytes !== undefined && file.size > this.maxBytes)
      throw new ProfilePictureValidationError(`The profile picture must be at most ${this.maxBytes} bytes.`);
    const extension = file.name.toLowerCase().split('.').pop() ?? '';
    const type = file.type.toLowerCase().replace(/^image\//, '');
    const matches = (value: string) => this.formats.includes(value === 'jpg' ? 'jpeg' : value);
    if (!matches(extension) && !(file.type.toLowerCase().startsWith('image/') && matches(type)))
      throw new ProfilePictureValidationError(`Supported profile picture formats: ${this.formats.join(', ').toUpperCase()}.`);
  }

  private async readRules(): Promise<void> {
    const {data} = await this.api.request<Capability[]>({path: '/api/capabilities'});
    if (!Array.isArray(data)) throw new Error('Invalid capabilities');
    const values = (name: Capability['name']) => data.filter(item => item?.name === name).map(item => item.value);
    const formatValues = values(CapabilityName.SUPPORTED_IMAGE_FORMATS);
    const sizeValues = values(CapabilityName.USER_IMAGE_MAX_SIZE_BYTES);
    if (formatValues.length !== 1 || typeof formatValues[0] !== 'string' || sizeValues.length > 1) throw Error('Invalid image rules');
    const formats = formatValues[0].split(',').map(value => value.trim().toLowerCase().replace(/^image\//, '').replace(/^\./, ''))
      .filter(value => /^[a-z0-9]+$/.test(value)).map(value => value === 'jpg' ? 'jpeg' : value);
    if (!formats.length) throw Error('Missing image formats');
    const size = sizeValues.length ? Number(sizeValues[0]) : undefined;
    if (size !== undefined && (!Number.isSafeInteger(size) || size <= 0)) throw Error('Invalid image limit');
    this.formats = [...new Set(formats)];
    this.maxBytes = size;
    this.accept.set(this.formats.flatMap(format => format === 'jpeg' ? ['image/jpeg', '.jpg', '.jpeg'] : [`image/${format}`, `.${format}`]).join(','));
  }
}

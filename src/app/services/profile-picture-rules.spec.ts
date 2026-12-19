import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { ApiTransport } from './api-transport';
import { ProfilePictureRules } from './profile-picture-rules';

it('uses advertised formats for the file picker and accepts the JPEG extension — supports jpeg equals true', async () => {
  const capabilities = [
    { name: 'SUPPORTED_IMAGE_FORMATS', value: 'PNG,JPEG' },
    { name: 'USER_IMAGE_MAX_SIZE_BYTES', value: '4' },
  ];
  const request = vi.fn().mockResolvedValue({ data: capabilities });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const rules = TestBed.inject(ProfilePictureRules);
  await rules.validate(new File(['ok'], 'photo.jpg', { type: 'image/jpeg' }));
  const acceptedFormats = rules.accept();
  const supportsJpeg = acceptedFormats.includes('.jpg');
  acceptedFormats.includes('gif');
  expect(supportsJpeg).toEqual(true);
});

it('uses advertised formats for the file picker and accepts the JPEG extension — supports gif equals false', async () => {
  const capabilities = [
    { name: 'SUPPORTED_IMAGE_FORMATS', value: 'PNG,JPEG' },
    { name: 'USER_IMAGE_MAX_SIZE_BYTES', value: '4' },
  ];
  const request = vi.fn().mockResolvedValue({ data: capabilities });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const rules = TestBed.inject(ProfilePictureRules);
  await rules.validate(new File(['ok'], 'photo.jpg', { type: 'image/jpeg' }));
  const acceptedFormats = rules.accept();
  acceptedFormats.includes('.jpg');
  const supportsGif = acceptedFormats.includes('gif');
  expect(supportsGif).toEqual(false);
});

it('uses advertised formats for the file picker and accepts the JPEG extension — request call count equals 1', async () => {
  const capabilities = [
    { name: 'SUPPORTED_IMAGE_FORMATS', value: 'PNG,JPEG' },
    { name: 'USER_IMAGE_MAX_SIZE_BYTES', value: '4' },
  ];
  const request = vi.fn().mockResolvedValue({ data: capabilities });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const rules = TestBed.inject(ProfilePictureRules);
  await rules.validate(new File(['ok'], 'photo.jpg', { type: 'image/jpeg' }));
  const acceptedFormats = rules.accept();
  acceptedFormats.includes('.jpg');
  acceptedFormats.includes('gif');
  expect(request.mock.calls.length).toEqual(1);
});

it.each([
  { file: new File([], 'empty.png', { type: 'image/png' }), message: 'non-empty' },
  { file: new File(['large'], 'large.png', { type: 'image/png' }), message: '4 bytes' },
  { file: new File(['ok'], 'image.gif', { type: 'image/gif' }), message: 'PNG, JPEG' },
])('rejects invalid image before upload ($message)', async ({ file, message }) => {
  const capabilities = [
    { name: 'SUPPORTED_IMAGE_FORMATS', value: 'PNG,JPEG' },
    { name: 'USER_IMAGE_MAX_SIZE_BYTES', value: '4' },
  ];
  const request = vi.fn().mockResolvedValue({ data: capabilities });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const rules = TestBed.inject(ProfilePictureRules);
  await expect(rules.validate(file)).rejects.toThrow(message);
});

it('fails closed and can retry when metadata is unavailable — first failure message equals', async () => {
  const capabilities = [
    { name: 'SUPPORTED_IMAGE_FORMATS', value: 'PNG,JPEG' },
    { name: 'USER_IMAGE_MAX_SIZE_BYTES', value: '4' },
  ];
  const request = vi
    .fn()
    .mockRejectedValueOnce(Error('network'))
    .mockResolvedValueOnce({ data: capabilities });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const rules = TestBed.inject(ProfilePictureRules);
  const file = new File(['ok'], 'photo.png', { type: 'image/png' });
  let firstFailureMessage: string | undefined;
  try {
    await rules.validate(file);
  } catch (error) {
    if (error instanceof Error) {
      firstFailureMessage = error.message;
    }
  }
  await rules.validate(file);
  expect(firstFailureMessage).toEqual(expect.stringContaining('rules are unavailable'));
});

it('fails closed and can retry when metadata is unavailable — retry result is', async () => {
  const capabilities = [
    { name: 'SUPPORTED_IMAGE_FORMATS', value: 'PNG,JPEG' },
    { name: 'USER_IMAGE_MAX_SIZE_BYTES', value: '4' },
  ];
  const request = vi
    .fn()
    .mockRejectedValueOnce(Error('network'))
    .mockResolvedValueOnce({ data: capabilities });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const rules = TestBed.inject(ProfilePictureRules);
  const file = new File(['ok'], 'photo.png', { type: 'image/png' });

  try {
    await rules.validate(file);
  } catch (error) {
    if (error instanceof Error) {
    }
  }
  const retryResult = await rules.validate(file);
  expect(retryResult).toBe(undefined);
});

it('fails closed and can retry when metadata is unavailable — request call count is 2', async () => {
  const capabilities = [
    { name: 'SUPPORTED_IMAGE_FORMATS', value: 'PNG,JPEG' },
    { name: 'USER_IMAGE_MAX_SIZE_BYTES', value: '4' },
  ];
  const request = vi
    .fn()
    .mockRejectedValueOnce(Error('network'))
    .mockResolvedValueOnce({ data: capabilities });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const rules = TestBed.inject(ProfilePictureRules);
  const file = new File(['ok'], 'photo.png', { type: 'image/png' });

  try {
    await rules.validate(file);
  } catch (error) {
    if (error instanceof Error) {
    }
  }
  await rules.validate(file);
  expect(request.mock.calls.length).toBe(2);
});

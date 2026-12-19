import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { ApiTransport } from '../../services/api-transport';
import { TestDataProfiles } from './test-data-profiles';

it('saves to the advertised collection link and preserves value whitespace and empty strings', async () => {
  const request = vi.fn().mockResolvedValueOnce({ data: { id: 8 } });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const profiles = TestBed.inject(TestDataProfiles);
  await profiles.save('/tenant/api/test-data', '  Shared  ', [
    { key: ' phrase ', value: '  padded  ' },
    { key: 'empty', value: '' },
    { key: '', value: '' },
  ]);
  expect(request.mock.calls[0][0]).toMatchObject({
    href: '/tenant/api/test-data',
    method: 'PUT',
    body: JSON.stringify({
      label: 'Shared',
      values: [
        { key: 'phrase', value: '  padded  ' },
        { key: 'empty', value: '' },
      ],
    }),
  });
});

it('rejects duplicate keys after trimming whitespace before sending — failure message equals', async () => {
  const request = vi.fn();
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const profiles = TestBed.inject(TestDataProfiles);
  let failureMessage: string | undefined;
  try {
    await profiles.save('/update', 'Profile', [
      { key: ' id', value: '' },
      { key: 'id ', value: '' },
    ]);
  } catch (error) {
    if (error instanceof Error) {
      failureMessage = error.message;
    }
  }
  expect(failureMessage).toEqual(expect.stringContaining('more than once'));
});

it('rejects duplicate keys after trimming whitespace before sending — request call count is 0', async () => {
  const request = vi.fn();
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const profiles = TestBed.inject(TestDataProfiles);

  try {
    await profiles.save('/update', 'Profile', [
      { key: ' id', value: '' },
      { key: 'id ', value: '' },
    ]);
  } catch (error) {
    if (error instanceof Error) {
    }
  }
  expect(request.mock.calls.length).toBe(0);
});

it('rejects a test data value that has no key before sending — failure message equals', async () => {
  const request = vi.fn();
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const profiles = TestBed.inject(TestDataProfiles);
  let failureMessage: string | undefined;
  try {
    await profiles.save('/update', 'Profile', [{ key: '', value: 'one' }]);
  } catch (error) {
    if (error instanceof Error) {
      failureMessage = error.message;
    }
  }
  expect(failureMessage).toEqual(expect.stringContaining('needs a key'));
});

it('rejects a test data value that has no key before sending — request call count is 0', async () => {
  const request = vi.fn();
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const profiles = TestBed.inject(TestDataProfiles);

  try {
    await profiles.save('/update', 'Profile', [{ key: '', value: 'one' }]);
  } catch (error) {
    if (error instanceof Error) {
    }
  }
  expect(request.mock.calls.length).toBe(0);
});

it('loads a retired profile using the global include-retired link — loaded profile equals', async () => {
  const signal = new AbortController().signal;
  const profile = { id: 5, label: 'Old', retired: true, values: [{ key: 'k', value: 'v' }] };
  const request = vi.fn().mockResolvedValue({ data: profile });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const profiles = TestBed.inject(TestDataProfiles);
  const loadedProfile = await profiles.load(5, signal);

  expect(loadedProfile).toEqual(profile);
});

it('loads a retired profile using the global include-retired link — profile request equals path /api/test-data/5?includeRetired=true', async () => {
  const signal = new AbortController().signal;
  const profile = { id: 5, label: 'Old', retired: true, values: [{ key: 'k', value: 'v' }] };
  const request = vi.fn().mockResolvedValue({ data: profile });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const profiles = TestBed.inject(TestDataProfiles);
  await profiles.load(5, signal);
  const profileRequest = request.mock.calls[0][0];

  expect(profileRequest).toEqual({ path: '/api/test-data/5?includeRetired=true', signal });
});

it('rejects a response that belongs to a different profile ID', async () => {
  const request = vi
    .fn()
    .mockResolvedValue({ data: { id: 6, label: 'Different profile', values: [] } });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const profiles = TestBed.inject(TestDataProfiles);

  await expect(profiles.load(5, new AbortController().signal)).rejects.toThrow('incomplete');
});

it('rejects an incomplete profile response', async () => {
  const request = vi.fn().mockResolvedValue({ data: { id: 5 } });
  TestBed.configureTestingModule({ providers: [{ provide: ApiTransport, useValue: { request } }] });
  const profiles = TestBed.inject(TestDataProfiles);

  await expect(profiles.load(5, new AbortController().signal)).rejects.toThrow('incomplete');
});

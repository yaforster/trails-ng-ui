import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import type { UserProfile } from '../generated/hateoas/types.gen';
import { ApiTransport } from './api-transport';
import { UserProfileService } from './user-profile';

const profile: UserProfile = {userId: 'user', links: {self: {href: '/user/profile'}}};

it('does not update a profile without an advertised update link', async () => {
  const request = vi.fn();
  TestBed.configureTestingModule({providers: [{provide: ApiTransport, useValue: {request}}]});
  let failureMessage: string | undefined;
  try {
    await TestBed.inject(UserProfileService).save(profile, {firstName: 'Ada'});
  } catch (error) {
    if (error instanceof Error) {
      failureMessage = error.message;
    }
  }
  expect({ failureMessage, requestCount: request.mock.calls.length })
    .toMatchObject({ failureMessage: expect.stringContaining('unavailable'), requestCount: 0 });
});

it('sends profile changes to the advertised update link', async () => {
  const request = vi.fn().mockResolvedValue({data: profile});
  TestBed.configureTestingModule({providers: [{provide: ApiTransport, useValue: {request}}]});
  const editable = {...profile, links: {...profile.links, update: {href: '/user/profile'}}};
  await TestBed.inject(UserProfileService).save(editable, {firstName: 'Ada'});
  expect(request.mock.calls[0][0]).toMatchObject({href: '/user/profile', method: 'PUT', body: '{"firstName":"Ada"}'});
});

it('does not request a picture when no picture link is advertised', async () => {
  const request = vi.fn();
  TestBed.configureTestingModule({providers: [{provide: ApiTransport, useValue: {request}}]});
  const picture = await TestBed.inject(UserProfileService).picture(profile);
  expect({ picture, requestCount: request.mock.calls.length }).toEqual({ picture: null, requestCount: 0 });
});

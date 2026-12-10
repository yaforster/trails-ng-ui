import { inject, Injectable } from '@angular/core';
import type { Link, UserProfile, UserProfileUpdate } from '../generated/hateoas/types.gen';
import { ApiTransport } from './api-transport';

@Injectable({providedIn: 'root'})
export class UserProfileService {
  private readonly api = inject(ApiTransport);

  async load(): Promise<UserProfile> {
    return (await this.api.request<UserProfile>({path: '/user/profile'})).data;
  }

  async save(profile: UserProfile, update: UserProfileUpdate): Promise<UserProfile> {
    return (await this.api.request<UserProfile>({href: this.href(profile.links.update), method: 'PUT',
      headers: {'Content-Type': 'application/json'}, body: JSON.stringify(update)})).data;
  }

  async picture(profile: UserProfile): Promise<Blob | null> {
    if (!profile.links.getProfilePicture?.href) return null;
    return (await this.api.request<Blob>({href: this.href(profile.links.getProfilePicture), response: 'blob'})).data;
  }

  async uploadPicture(profile: UserProfile, file: File): Promise<void> {
    const body = new FormData();
    body.append('file', file);
    await this.api.request({href: this.href(profile.links.uploadProfilePicture), method: 'PUT', body});
  }

  async deletePicture(profile: UserProfile): Promise<void> {
    await this.api.request({href: this.href(profile.links.deleteProfilePicture), method: 'DELETE'});
  }

  private href(link?: Link): string {
    if (!link?.href || link.templated) throw new Error('The requested profile action is unavailable.');
    return link.href;
  }
}

import { Component, inject, OnDestroy, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrAlertModule, ClrFormsModule, ClrModalModule } from '@clr/angular';
import { ClrIcon, ClarityIcons, userIcon } from '@clr/angular/icon';
import type { UserProfile, UserProfileUpdate } from '../generated/hateoas/types.gen';
import { UserProfileService } from '../services/user-profile';
import { ProfilePictureRules, ProfilePictureValidationError } from '../services/profile-picture-rules';

ClarityIcons.addIcons(userIcon);

@Component({
  selector: 'app-user-profile',
  imports: [FormsModule, ClrAlertModule, ClrFormsModule, ClrModalModule, ClrIcon],
  template: `
    <button type="button" class="nav-link theme-toggle" aria-label="User profile" title="User profile" (click)="show()">
      <clr-icon shape="user" aria-hidden="true" />
    </button>
    <clr-modal [(clrModalOpen)]="open" [clrModalClosable]="!busy()">
      <h3 class="modal-title">User profile</h3>
      <div class="modal-body">
        @if (error()) { <clr-alert clrAlertType="danger" [clrAlertClosable]="false"><clr-alert-item><span class="alert-text">{{error()}}</span></clr-alert-item></clr-alert> }
        @if (busy() && !profile()) { <p role="status">Loading profile…</p> }
        @if (profile(); as current) {
          @if (pictureUrl()) { <img class="profile-picture" [src]="pictureUrl()" alt="Profile picture" /> }
          <div class="picture-actions">
            @if (current.links.uploadProfilePicture?.href) {
              <label class="btn btn-sm btn-outline">Upload picture<input type="file" [accept]="pictureRules.accept()" [disabled]="busy()" (change)="upload($event)" hidden /></label>
            }
            @if (current.links.deleteProfilePicture?.href) {
              <button type="button" class="btn btn-sm btn-danger-outline" [disabled]="busy()" (click)="removePicture()">Remove picture</button>
            }
          </div>
          <p>User ID: {{current.userId}}</p>
          <form clrForm #form="ngForm" (ngSubmit)="save()">
            <clr-input-container><label>First name</label><input clrInput name="firstName" maxlength="100" [(ngModel)]="draft.firstName" [disabled]="!current.links.update?.href || busy()" /></clr-input-container>
            <clr-input-container><label>Last name</label><input clrInput name="lastName" maxlength="100" [(ngModel)]="draft.lastName" [disabled]="!current.links.update?.href || busy()" /></clr-input-container>
            <clr-input-container><label>Email</label><input clrInput type="email" email name="email" maxlength="255" [(ngModel)]="draft.email" [disabled]="!current.links.update?.href || busy()" /><clr-control-error>Enter a valid email address.</clr-control-error></clr-input-container>
            <clr-input-container><label>Phone</label><input clrInput type="tel" name="phoneNumber" maxlength="50" [(ngModel)]="draft.phoneNumber" [disabled]="!current.links.update?.href || busy()" /></clr-input-container>
            @if (current.links.update?.href) { <button type="submit" class="btn btn-primary" [disabled]="form.invalid || busy()">Save</button> }
          </form>
        }
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-outline" [disabled]="busy()" (click)="open = false">Close</button>
      </div>
    </clr-modal>
  `,
  styles: [`.profile-picture { width: 4rem; height: 4rem; object-fit: cover; border-radius: 50%; } .picture-actions { margin-top: var(--space-sm); }`],
})
export class UserProfileComponent implements OnDestroy {
  private readonly service = inject(UserProfileService);
  readonly pictureRules = inject(ProfilePictureRules);
  readonly profile = signal<UserProfile | null>(null);
  readonly pictureUrl = signal<string | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  open = false;
  draft: UserProfileUpdate = {};

  async show(): Promise<void> {
    this.open = true;
    this.profile.set(null);
    this.replacePicture(null);
    void this.pictureRules.load().catch(() => undefined);
    await this.perform(async () => this.load());
  }

  async save(): Promise<void> {
    const profile = this.profile();
    if (!profile) return;
    await this.perform(async () => { this.profile.set(await this.service.save(profile, this.draft)); });
  }

  async upload(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    const profile = this.profile();
    input.value = '';
    if (!file || !profile) return;
    await this.perform(async () => { await this.pictureRules.validate(file); await this.service.uploadPicture(profile, file); await this.load(); });
  }

  async removePicture(): Promise<void> {
    const profile = this.profile();
    if (!profile) return;
    await this.perform(async () => { await this.service.deletePicture(profile); await this.load(); });
  }

  ngOnDestroy(): void { this.replacePicture(null); }

  private async load(): Promise<void> {
    const profile = await this.service.load();
    this.profile.set(profile);
    this.draft = {firstName: profile.firstName ?? '', lastName: profile.lastName ?? '',
      email: profile.email ?? '', phoneNumber: profile.phoneNumber ?? ''};
    this.replacePicture(null);
    try {
      const picture = await this.service.picture(profile);
      if (picture?.size) this.replacePicture(URL.createObjectURL(picture));
    } catch { /* The profile remains usable when its picture cannot be loaded. */ }
  }

  private replacePicture(url: string | null): void {
    const previous = this.pictureUrl();
    this.pictureUrl.set(url);
    if (previous) URL.revokeObjectURL(previous);
  }

  private async perform(action: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true); this.error.set('');
    try { await action(); }
    catch (error) { this.error.set(error instanceof ProfilePictureValidationError ? error.message : 'The profile request could not be completed. Please try again.'); }
    finally { this.busy.set(false); }
  }
}

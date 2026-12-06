import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PreviewFacade } from '../../services/preview-facade';
import type { Access } from '../../shared/domain/workspace';
import { ClrAlertModule, ClrInputModule } from '@clr/angular';

@Component({imports:[RouterLink,ClrInputModule,ClrAlertModule],template:`
  <main class="login-wrapper landing clr-row clr-no-gutters"><section class="login clr-col-12 clr-col-md-6 clr-col-lg-4"><div class="login-body">
    <small>{{live ? 'LIVE SERVICE' : 'TRAILS / WORKSPACE ACCESS'}}</small>
    @if (!live || state() === 'protected') {
      <h1 class="title">Sign in to Trails</h1><p>Provider sign-in is unavailable in this release.</p>
      <div class="login-group">
      @for (field of fields; track field) {
        <clr-input-container><label>{{field}}</label><input clrInput disabled [type]="field === 'Password' || field === 'Client secret' ? 'password' : 'text'"></clr-input-container>
      }
      <button type="button" class="btn btn-primary" disabled>Sign in</button></div>
    } @else {
      <h1>{{state() === 'unrestricted' ? 'Live workspace' : 'Service discovery'}}</h1>
      <clr-alert [clrAlertType]="state() === 'blocked' ? 'danger' : 'info'" [clrAlertLightweight]="true" role="status">
        <clr-alert-item><span class="alert-text">{{state() === 'unrestricted' ? 'Unrestricted access. Live catalogue operations are not available in this preview release.' : state() === 'blocked' ? 'Access blocked. Check the service configuration and connection.' : 'Checking access policy…'}}</span></clr-alert-item>
      </clr-alert>
      @if (state() === 'blocked') {<button class="btn" (click)="discover()">Retry discovery</button>}
    }
    <hr>
    @if (!live) {
      <p>Explore a populated local workspace. No credentials or service connection required.</p>
      <a class="btn btn-primary" routerLink="/preview/plans">Enter offline preview →</a>
      <a routerLink="/live">Check live service access</a>
    } @else {<a routerLink="/login">Return to workspace entry</a>}
  </div></section></main>`})
export class Login {
  private readonly facade = inject(PreviewFacade);
  readonly live = inject(ActivatedRoute).snapshot.data['live'] === true;
  readonly fields = ['Username','Password','Client ID','Client secret'];
  readonly state = signal<Access|'loading'>('loading');
  constructor() { if (this.live) void this.discover(); }
  async discover() { this.state.set('loading'); this.state.set(await this.facade.discoverLive()); }
}

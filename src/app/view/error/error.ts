import { Component, inject } from '@angular/core';
import { ClrAlertModule } from '@clr/angular';
import { ActivatedRoute, RouterLink } from '@angular/router';

@Component({imports:[RouterLink, ClrAlertModule],template:`
  <main class="login-wrapper landing clr-row clr-no-gutters"><section class="login clr-col-12 clr-col-md-6 clr-col-lg-4"><div class="login-body">
    <h1>{{denied ? 'Access denied' : 'We could not complete that request'}}</h1>
    <clr-alert clrAlertType="danger" [clrAlertLightweight]="true" role="alert">
      <clr-alert-item><span class="alert-text">{{denied ? 'You do not have access to this resource.' :
        'Please try again later or contact support.'}}</span></clr-alert-item>
    </clr-alert>
    <a routerLink="/login">Return to sign in</a>
  </div></section></main>`})
export class ErrorView {
  readonly denied = inject(ActivatedRoute).snapshot.queryParamMap.get('kind') === 'denied';
}

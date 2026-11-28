import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

@Component({imports:[RouterLink],template:`
  <main class="login-wrapper landing clr-row clr-no-gutters"><section class="login clr-col-12 clr-col-md-6 clr-col-lg-4"><div class="login-body">
    <h1>{{denied ? 'Access denied' : 'We could not complete that request'}}</h1>
    <p role="alert">{{denied ? 'You do not have access to this resource.' :
      'Please try again later or contact support.'}}</p>
    <a routerLink="/login">Return to sign in</a>
  </div></section></main>`})
export class ErrorView {
  readonly denied = inject(ActivatedRoute).snapshot.queryParamMap.get('kind') === 'denied';
}

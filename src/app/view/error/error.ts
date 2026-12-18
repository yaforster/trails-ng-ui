import { Component } from '@angular/core';
import { ClrAlertModule } from '@clr/angular';

@Component({imports:[ClrAlertModule],template:`
  <main class="login-wrapper landing clr-row clr-no-gutters" [style.backgroundImage]="backgroundImage"><section class="login clr-col-12 clr-col-md-6 clr-col-lg-4"><div class="login-body">
    <h1>We could not complete that request</h1>
    <clr-alert clrAlertType="danger" [clrAlertLightweight]="true" role="alert">
      <clr-alert-item><span class="alert-text">Check the configured service and try again later.</span></clr-alert-item>
    </clr-alert>
  </div></section></main>`})
export class ErrorView {
  protected readonly backgroundImage = `url("${new URL('preview-landscape.png', document.baseURI).href}")`;
}

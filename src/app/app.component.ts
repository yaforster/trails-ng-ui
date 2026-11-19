import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({selector:'app-root', imports:[RouterOutlet], template:`<header class="topbar"><b>◈ &nbsp; TRAILS</b><span>Execution workspace</span></header><router-outlet/>`})
export class AppComponent {}

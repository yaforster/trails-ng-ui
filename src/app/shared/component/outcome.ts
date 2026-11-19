import { Component, input } from '@angular/core';
import { ClrLabel } from '@clr/angular';
@Component({selector:'app-outcome',imports:[ClrLabel],template:`<clr-label [clrColor]="passed()?'success':'danger'" [clrText]="passed()?'Success':'Failure'"/>`})
export class Outcome { readonly passed = input.required<boolean>(); }

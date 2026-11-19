import { Routes } from '@angular/router';
import { Login } from './view/login/login';
import { Workspace } from './view/workspace';
import { Plans } from './view/plans/plans';
import { Modeller } from './view/modeller/modeller';
import { Results } from './view/results/results';
import { ResultDetail } from './view/results/result-detail';

export const routes: Routes = [
  { path:'', pathMatch:'full', redirectTo:'login' },
  { path:'login', component:Login },
  { path:'live', component:Login, data:{ live:true } },
  { path:'preview', component:Workspace, children:[
    { path:'', pathMatch:'full', redirectTo:'plans' },
    { path:'plans', component:Plans }, { path:'model/:planId', component:Modeller },
    { path:'results', component:Results }, { path:'results/:id', component:ResultDetail },
  ] },
  { path:'**', redirectTo:'login' },
];

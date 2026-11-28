import { defaultUrlMatcher, Routes, UrlMatcher } from '@angular/router';
import { Login } from './view/login/login';
import { Plans } from './view/plans/plans';

// Share one route instance so expanding the tree preserves its buttons and keyboard focus.
const matchCatalogue: UrlMatcher = (segments, group) => {
  for (const path of [
    'data',
    'data/applications/:applicationId',
    'data/applications/:applicationId/stages/:stageId/:section',
    'data/applications/:applicationId/stages/:stageId/:section/:recordId',
  ]) {
    const match = defaultUrlMatcher(segments, group, { path, pathMatch: 'full' });
    if (match) return match;
  }
  return null;
};

export const routes: Routes = [
  { path:'', pathMatch:'full', redirectTo:'data' },
  { path:'login', component:Login },
  { matcher: matchCatalogue, component: Plans },
  { path:'**', redirectTo:'data' },
];

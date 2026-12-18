import { defaultUrlMatcher, Routes, UrlMatcher } from '@angular/router';
import { Plans } from './view/plans/plans';
import { ErrorView } from './view/error/error';
import { LiveResultDetails } from './view/results/live-result-details';
import { MetricsDashboardComponent } from './features/metrics/metrics-dashboard.component';
import { LiveModeller } from './view/modeller/live-modeller';

// Share one route instance so expanding the tree preserves its buttons and keyboard focus.
const matchCatalogue: UrlMatcher = (segments, group) => {
  for (const path of [
    'data',
    'data/tags',
    'data/applications/:applicationId',
    'data/applications/:applicationId/stages/:stageId/:section',
    'data/applications/:applicationId/stages/:stageId/:section/:recordId',
    'test-results',
    'test-results/applications/:applicationId',
    'test-results/applications/:applicationId/stages/:stageId',
  ]) {
    const match = defaultUrlMatcher(segments, group, { path, pathMatch: 'full' });
    if (match) return match;
  }
  return null;
};

export const routes: Routes = [
  { path:'', pathMatch:'full', redirectTo:'data' },
  { path:'error', component:ErrorView },
  { path:'metrics', component: MetricsDashboardComponent },
  { path:'test-plan-modeller', component: LiveModeller },
  { path:'test-plan-modeller/applications/:applicationId/stages/:stageId', component: LiveModeller },
  { path:'test-results/:applicationId/:stageId/:testRunId', component: LiveResultDetails },
  { matcher: matchCatalogue, component: Plans },
  { path:'**', redirectTo:'data' },
];

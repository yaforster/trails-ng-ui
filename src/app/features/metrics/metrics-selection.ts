import type { ParamMap } from '@angular/router';
import type { MetricsSelection } from './metrics.models';

export function metricsSelectionFromParams(params: ParamMap): MetricsSelection | null {
  const applicationId = selectionId(params, 'applicationId');
  const stageId = selectionId(params, 'stageId');
  const testPlanId = selectionId(params, 'testPlanId');
  return applicationId !== null && stageId !== null && testPlanId !== null
    ? { applicationId, stageId, testPlanId } : null;
}

function selectionId(params: ParamMap, key: string): number | null {
  const values = params.getAll(key);
  if (values.length !== 1 || !/^\d+$/.test(values[0].trim())) return null;
  const id = Number(values[0]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

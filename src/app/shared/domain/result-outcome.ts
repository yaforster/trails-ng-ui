import type { ResultAction, ResultPath } from '../../services/result-details';

export type ResultOutcome = 'Success' | 'Failure' | 'Partial success' | 'Unknown';

export function pathOutcome(actions: readonly ResultAction[]): ResultOutcome {
  if (actions.length === 0) return 'Unknown';
  if (actions.some(isFailedAction)) return 'Failure';
  if (actions.every(isSuccessfulAction)) return 'Success';
  return 'Partial success';
}

export function testSetOutcome(paths: readonly ResultPath[]): ResultOutcome {
  if (paths.length === 0) return 'Unknown';
  const outcomes = paths.map(path => pathOutcome(path.actions));
  if (outcomes.every(outcome => outcome === 'Success')) return 'Success';
  if (outcomes.every(outcome => outcome === 'Failure')) return 'Failure';
  if (outcomes.includes('Unknown')) return 'Unknown';
  return 'Partial success';
}

function isFailedAction(action: ResultAction): boolean {
  return action.data.resultType === 'TECHNICAL_FAILURE' || action.data.resultType === 'VALIDATION_FAILURE';
}

function isSuccessfulAction(action: ResultAction): boolean {
  return action.data.resultType === 'SUCCESS';
}

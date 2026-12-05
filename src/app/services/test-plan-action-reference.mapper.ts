import type { Action, ActionDefinition } from '../generated/hateoas/types.gen';

export function mapStoredActionsToDefinitions(actions: readonly Action[]): ActionDefinition[] {
  const referenceIdByActionId = createReferenceIdByActionId(actions);

  return actions.map(action => ({
    label: action.label,
    referenceID: action.referenceID!,
    nextActions: (action.nextActions ?? []).map(
      actionId => referenceIdByActionId.get(actionId) ?? actionId,
    ),
    position: action.position,
    details: action.details!,
  }));
}

function createReferenceIdByActionId(actions: readonly Action[]): Map<number, number> {
  return new Map(actions.flatMap(action => {
    if (!Number.isSafeInteger(action.actionID) || !Number.isSafeInteger(action.referenceID)) {
      return [];
    }
    return [[action.actionID!, action.referenceID!] as const];
  }));
}

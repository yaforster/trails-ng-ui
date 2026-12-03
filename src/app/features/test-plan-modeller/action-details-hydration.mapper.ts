import type { ActionDetails, ActionDetailsType, ValueComputationInstruction, ValueComputationType } from '../../generated/hateoas/types.gen';
import { actionTypeSet, createDefaultActionFormState, valueComputationTypeSet, type ActionFormState } from './test-plan-modeller-graph.models';
import { getBooleanProperty, getElementValueSource, getNumberProperty, getObjectProperty, getRawProperty, getStringProperty, getViewportMove, getViewportMoveDirection, getViewportMoveUnit } from './action-details-readers';

export function normalizeActionDetails(details: ActionDetails): ActionDetails {
  const detailsType = getActionDetailsType(details);

  return {
    ...details,
    detailsType,
  } as ActionDetails;
}

export function getActionDetailsType(details: unknown): ActionDetailsType {
  const value = getStringProperty(details, 'detailsType', 'actionDetailsType', 'type');

  if (actionTypeSet.has(value as ActionDetailsType)) {
    return value as ActionDetailsType;
  }

  throw new Error('Loaded action is missing a supported action details type.');
}

export function getDetailsElementId(details: ActionDetails): number | null {
  switch (getActionDetailsType(details)) {
    case 'CHECK_EXISTENCE':
    case 'CLICK':
    case 'TYPING':
    case 'SELECTION':
    case 'TEXT_CHECK':
    case 'ELEMENT_VALUE_CHECK':
      return getNumberProperty(details, 'elementID', 'elementId');
    case 'SWITCH_WEBSITE':
    case 'LOCAL_STORAGE_SEARCH':
    case 'SESSION_STORAGE_SEARCH':
    case 'COOKIE_SEARCH':
    case 'EXPLICIT_WAIT':
    case 'DOWNLOADED_FILE_CHECK':
    case 'DOWNLOADED_DOCUMENT_TEXT_CHECK':
    case 'VIEWPORT_MOVE':
    case 'COORDINATE_CLICK':
    case 'RESIZE_VIEWPORT':
      return null;
  }
}

export function toActionFormState(details: ActionDetails): ActionFormState {
  const detailsType = getActionDetailsType(details);
  const action = {
    ...createDefaultActionFormState(),
    detailsType,
  };

  switch (detailsType) {
    case 'TYPING':
      return applyValueComputation(
        {
          ...action,
          clearBeforeTyping: getBooleanProperty(details, 'clearBeforeTyping') ?? false,
          delayAfterClearMillis: getNumberProperty(details, 'delayAfterClearMillis') ?? 0,
        },
        getObjectProperty<ValueComputationInstruction>(details, 'valueComputation'),
      );
    case 'SWITCH_WEBSITE':
    case 'SELECTION':
    case 'TEXT_CHECK':
      return applyValueComputation(
        action,
        getObjectProperty<ValueComputationInstruction>(details, 'valueComputation'),
      );
    case 'ELEMENT_VALUE_CHECK':
      return applyValueComputation(
        {
          ...action,
          elementValueSource: getElementValueSource(details) ?? 'ATTRIBUTE',
          elementValueName: getStringProperty(details, 'valueName') ?? '',
        },
        getObjectProperty<ValueComputationInstruction>(details, 'valueComputation'),
      );
    case 'LOCAL_STORAGE_SEARCH':
    case 'SESSION_STORAGE_SEARCH':
      return applyValueComputation(
        {
          ...action,
          storageKey: getStringProperty(details, 'storageKey') ?? '',
        },
        getObjectProperty<ValueComputationInstruction>(details, 'valueComputation'),
      );
    case 'COOKIE_SEARCH':
      return applyValueComputation(
        {
          ...action,
          cookieName: getStringProperty(details, 'cookieName') ?? '',
        },
        getObjectProperty<ValueComputationInstruction>(details, 'valueComputation'),
      );
    case 'EXPLICIT_WAIT':
      return {
        ...action,
        delayMillis: getNumberProperty(details, 'delayMillis') ?? 0,
      };
    case 'COORDINATE_CLICK':
      return {
        ...action,
        xCoordinate: getRawProperty(details, 'xCoordinate'),
        yCoordinate: getRawProperty(details, 'yCoordinate'),
      };
    case 'RESIZE_VIEWPORT':
      return {
        ...action,
        viewportWidth: getRawProperty(details, 'viewportWidth'),
        viewportHeight: getRawProperty(details, 'viewportHeight'),
      };
    case 'DOWNLOADED_FILE_CHECK':
      return {
        ...action,
        downloadedFileName: getStringProperty(details, 'fileName') ?? '',
      };
    case 'DOWNLOADED_DOCUMENT_TEXT_CHECK':
      return {
        ...action,
        downloadedDocumentFileName: getStringProperty(details, 'fileName') ?? '',
        downloadedDocumentExpectedText: getStringProperty(details, 'expectedText') ?? '',
        downloadedDocumentCaseSensitive: getBooleanProperty(details, 'caseSensitive') ?? false,
      };
    case 'VIEWPORT_MOVE':
      return {
        ...action,
        viewportMovement: getViewportMove(details) ?? 'SCROLL_BY',
        viewportDirection: getViewportMoveDirection(details) ?? 'DOWN',
        viewportAmount: getNumberProperty(details, 'amount') ?? 1,
        viewportUnit: getViewportMoveUnit(details) ?? 'VIEWPORTS',
        viewportDelayAfterMoveMillis: getNumberProperty(details, 'delayAfterMoveMillis') ?? 0,
      };
    case 'CHECK_EXISTENCE':
    case 'CLICK':
      return action;
  }
}

function applyValueComputation(
  action: ActionFormState,
  valueComputation: ValueComputationInstruction | undefined,
): ActionFormState {
  const computation = normalizeValueComputation(valueComputation);

  if (!computation) {
    return action;
  }

  switch (computation.computation) {
    case 'FIXED':
      return {
        ...action,
        valueComputationType: 'FIXED',
        value: computation.value,
      };
    case 'RELATIVE_DATE':
      return {
        ...action,
        valueComputationType: 'RELATIVE_DATE',
        offsetDays: computation.offsetDays,
        formatPattern: computation.formatPattern,
      };
    case 'RANDOM':
      return {
        ...action,
        valueComputationType: 'RANDOM',
        prefix: computation.prefix,
        charPool: computation.charPool,
        randomStringLength: computation.randomStringLength,
        suffix: computation.suffix,
      };
    case 'TIMESTAMP_NOW':
      return {
        ...action,
        valueComputationType: 'TIMESTAMP_NOW',
        formatPattern: computation.formatPattern,
      };
    case 'SYSTEM_VAR':
      return {
        ...action,
        valueComputationType: 'SYSTEM_VAR',
        variableName: computation.variableName,
        defaultValue: computation.defaultValue,
      };
    case 'TEST_DATA':
      return {
        ...action,
        valueComputationType: 'TEST_DATA',
        testDataId: computation.testDataId,
        key: computation.key,
      };
  }
}

function normalizeValueComputation(
  valueComputation: ValueComputationInstruction | undefined,
): ValueComputationInstruction | undefined {
  if (!valueComputation) {
    return undefined;
  }

  const computation = getStringProperty(valueComputation, 'computation', 'computationType', 'type');

  if (!valueComputationTypeSet.has(computation as ValueComputationType)) {
    return valueComputation;
  }

  return {
    ...valueComputation,
    computation,
  } as ValueComputationInstruction;
}

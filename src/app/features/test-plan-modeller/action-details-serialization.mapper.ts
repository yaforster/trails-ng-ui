import type { ActionDetails, ValueComputationInstruction } from '../../generated/hateoas/types.gen';
import type { ActionFormState, ElementFlowNode } from './test-plan-modeller-graph.models';

export function toActionDetails(node: ElementFlowNode): ActionDetails {
  const detailsType = node.action.detailsType;

  if (detailsType === null) {
    throw new Error('Cannot generate action details before an action type has been selected.');
  }

  const valueComputation = toValueComputation(node.action);

  switch (detailsType) {
    case 'CHECK_EXISTENCE':
    case 'CLICK':
      return {
        detailsType,
        elementID: requireElementId(node),
      } as ActionDetails;
    case 'COORDINATE_CLICK':
      return {
        detailsType,
        xCoordinate: node.action.xCoordinate,
        yCoordinate: node.action.yCoordinate,
      } as ActionDetails;
    case 'RESIZE_VIEWPORT':
      return {
        detailsType,
        viewportWidth: node.action.viewportWidth,
        viewportHeight: node.action.viewportHeight,
      } as ActionDetails;
    case 'TYPING':
      return {
        detailsType,
        elementID: requireElementId(node),
        clearBeforeTyping: node.action.clearBeforeTyping,
        delayAfterClearMillis: Math.max(0, node.action.delayAfterClearMillis),
        valueComputation,
      } as ActionDetails;
    case 'SELECTION':
    case 'TEXT_CHECK':
      return {
        detailsType,
        elementID: requireElementId(node),
        valueComputation,
      } as ActionDetails;
    case 'ELEMENT_VALUE_CHECK':
      return {
        detailsType,
        elementID: requireElementId(node),
        valueSource: node.action.elementValueSource,
        valueName: node.action.elementValueName,
        valueComputation,
      } as ActionDetails;
    case 'SWITCH_WEBSITE':
      return {
        detailsType,
        valueComputation,
      } as ActionDetails;
    case 'LOCAL_STORAGE_SEARCH':
    case 'SESSION_STORAGE_SEARCH':
      return {
        detailsType,
        storageKey: node.action.storageKey,
        valueComputation,
      } as ActionDetails;
    case 'COOKIE_SEARCH':
      return {
        detailsType,
        cookieName: node.action.cookieName,
        valueComputation,
      } as ActionDetails;
    case 'EXPLICIT_WAIT':
      return {
        detailsType,
        delayMillis: Math.max(0, node.action.delayMillis),
      } as ActionDetails;
    case 'DOWNLOADED_FILE_CHECK':
      return {
        detailsType,
        fileName: node.action.downloadedFileName.trim(),
      } as ActionDetails;
    case 'DOWNLOADED_DOCUMENT_TEXT_CHECK':
      return {
        detailsType,
        fileName: node.action.downloadedDocumentFileName.trim(),
        expectedText: node.action.downloadedDocumentExpectedText,
        caseSensitive: node.action.downloadedDocumentCaseSensitive,
      } as ActionDetails;
    case 'VIEWPORT_MOVE':
      return {
        detailsType,
        movement: node.action.viewportMovement,
        direction: node.action.viewportDirection,
        amount: Math.max(0, node.action.viewportAmount),
        unit: node.action.viewportUnit,
        delayAfterMoveMillis: Math.max(0, node.action.viewportDelayAfterMoveMillis),
      } as ActionDetails;
  }
}

function toValueComputation(action: ActionFormState): ValueComputationInstruction {
  switch (action.valueComputationType) {
    case 'FIXED':
      return {
        computation: 'FIXED',
        value: action.value,
      } as ValueComputationInstruction;
    case 'RELATIVE_DATE':
      return {
        computation: 'RELATIVE_DATE',
        offsetDays: action.offsetDays,
        formatPattern: action.formatPattern,
      } as ValueComputationInstruction;
    case 'RANDOM':
      return {
        computation: 'RANDOM',
        prefix: action.prefix,
        charPool: action.charPool,
        randomStringLength: action.randomStringLength,
        suffix: action.suffix,
      } as ValueComputationInstruction;
    case 'TIMESTAMP_NOW':
      return {
        computation: 'TIMESTAMP_NOW',
        formatPattern: action.formatPattern,
      } as ValueComputationInstruction;
    case 'SYSTEM_VAR':
      return {
        computation: 'SYSTEM_VAR',
        variableName: action.variableName,
        defaultValue: action.defaultValue,
      } as ValueComputationInstruction;
    case 'TEST_DATA':
      return {
        computation: 'TEST_DATA',
        testDataId: action.testDataId ?? 0,
        key: action.key,
      } as ValueComputationInstruction;
  }
}

function requireElementId(node: ElementFlowNode): number {
  return node.elementId ?? 0;
}

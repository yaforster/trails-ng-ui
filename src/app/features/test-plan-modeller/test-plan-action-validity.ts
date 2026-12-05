import type { ActionFormState, ElementFlowNode } from './test-plan-modeller-graph.models';
import { getNumberProperty } from './action-details-readers';

export function isCompleteAction(node: ElementFlowNode): boolean {
  return getActionValidation(node).valid;
}

export interface ActionValidation {
  valid: boolean;
  message: string | null;
}

export function getActionValidation(node: ElementFlowNode): ActionValidation {
  const message = getActionValidationMessage(node);
  return { valid: message === null, message };
}

function getActionValidationMessage(node: ElementFlowNode): string | null {
  if (node.label.trim().length === 0) return 'Enter an action label.';
  if (node.action.detailsType === null) return 'Select an action type.';
  if (node.elementId === null && actionRequiresElement(node.action.detailsType)) {
    return 'Select an element for this action.';
  }
  if (node.action.detailsType === 'ELEMENT_VALUE_CHECK' && !node.action.elementValueName.trim()) {
    return 'Enter the name to read.';
  }
  if (node.action.detailsType === 'DOWNLOADED_FILE_CHECK' && !node.action.downloadedFileName.trim()) {
    return 'Enter the downloaded file name.';
  }
  if (node.action.detailsType === 'DOWNLOADED_DOCUMENT_TEXT_CHECK') {
    if (!node.action.downloadedDocumentFileName.trim()) return 'Enter the downloaded document name.';
    if (!node.action.downloadedDocumentExpectedText.trim()) return 'Enter the expected document text.';
  }
  if (node.action.detailsType === 'COORDINATE_CLICK' && !hasValidViewportCoordinates(node.action)) {
    return 'Enter valid non-negative integer coordinates.';
  }
  if (node.action.detailsType === 'RESIZE_VIEWPORT' && !hasValidViewportDimensions(node.action)) {
    return 'Enter valid positive integer viewport dimensions.';
  }
  if (node.action.valueComputationType === 'TEST_DATA') {
    if (node.action.testDataId === null) return 'Select a test data profile.';
    if (!node.action.key.trim()) return 'Select a key from the test data profile.';
  }
  return null;
}

function actionRequiresElement(type: ActionFormState['detailsType']): boolean {
  return type !== null && [
    'CHECK_EXISTENCE', 'CLICK', 'TYPING', 'SELECTION', 'TEXT_CHECK', 'ELEMENT_VALUE_CHECK',
  ].includes(type);
}

export function getReferenceList(value: unknown): number[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => {
      if (typeof item === 'number') {
        return item;
      }

      if (typeof item === 'string') {
        const parsed = Number(item);
        return Number.isFinite(parsed) ? parsed : null;
      }

      return getNumberProperty(item, 'referenceID', 'referenceId', 'id', 'actionID', 'actionId');
    })
    .filter((item): item is number => item !== null);
}

export function hasCompleteValueComputation(action: ActionFormState): boolean {
  if (action.detailsType === 'ELEMENT_VALUE_CHECK' && action.elementValueName.trim().length === 0) {
    return false;
  }

  if (action.detailsType === 'COORDINATE_CLICK' && !hasValidViewportCoordinates(action)) {
    return false;
  }

  if (action.detailsType === 'RESIZE_VIEWPORT' && !hasValidViewportDimensions(action)) {
    return false;
  }

  if (
    action.detailsType === 'DOWNLOADED_FILE_CHECK' &&
    action.downloadedFileName.trim().length === 0
  ) {
    return false;
  }

  if (
    action.detailsType === 'DOWNLOADED_DOCUMENT_TEXT_CHECK' &&
    (action.downloadedDocumentFileName.trim().length === 0 ||
      action.downloadedDocumentExpectedText.trim().length === 0)
  ) {
    return false;
  }

  if (action.valueComputationType !== 'TEST_DATA') {
    return true;
  }

  return action.testDataId !== null && action.key.trim().length > 0;
}

export function hasValidViewportCoordinates(action: ActionFormState): boolean {
  return (
    isValidViewportCoordinate(action.xCoordinate) && isValidViewportCoordinate(action.yCoordinate)
  );
}

export function hasValidViewportDimensions(action: ActionFormState): boolean {
  return (
    isValidViewportDimension(action.viewportWidth) &&
    isValidViewportDimension(action.viewportHeight)
  );
}

function isValidViewportCoordinate(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= 2147483647
  );
}

function isValidViewportDimension(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 2147483647
  );
}

import type { ActionFormState, ElementFlowNode } from './test-plan-modeller-graph.models';
import { getNumberProperty } from './action-details-readers';

export function isCompleteAction(node: ElementFlowNode): boolean {
  return (
    node.label.trim().length > 0 &&
    node.action.detailsType !== null &&
    hasCompleteValueComputation(node.action)
  );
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

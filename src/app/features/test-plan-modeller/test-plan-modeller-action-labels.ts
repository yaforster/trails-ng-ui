import type { ActionDetailsType } from '../../generated/hateoas/types.gen';

const actionLabels: Record<ActionDetailsType, string> = {
  CHECK_EXISTENCE: 'Check existence',
  CLICK: 'Click',
  TYPING: 'Type text',
  SWITCH_WEBSITE: 'Switch website',
  SELECTION: 'Select option',
  TEXT_CHECK: 'Check text',
  LOCAL_STORAGE_SEARCH: 'Local storage',
  SESSION_STORAGE_SEARCH: 'Session storage',
  COOKIE_SEARCH: 'Cookie search',
  EXPLICIT_WAIT: 'Wait',
  ELEMENT_VALUE_CHECK: 'Read element',
  DOWNLOADED_FILE_CHECK: 'Downloaded file',
  DOWNLOADED_DOCUMENT_TEXT_CHECK: 'Document text',
  VIEWPORT_MOVE: 'Move viewport',
  COORDINATE_CLICK: 'Coordinate click',
  RESIZE_VIEWPORT: 'Resize viewport',
};

export function actionTypeLabel(actionType: ActionDetailsType): string {
  return actionLabels[actionType];
}

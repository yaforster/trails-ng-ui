import type { ActionDetailsType } from '../../generated/hateoas/types.gen';
import type { ElementPaletteItem } from './test-plan-modeller-graph.service';

export function actionTypeIcon(actionType: ActionDetailsType | null): string {
  switch (actionType) {
    case 'CHECK_EXISTENCE':
      return '✓';
    case 'CLICK':
      return '↖';
    case 'TYPING':
      return '⌨';
    case 'SWITCH_WEBSITE':
      return '↗';
    case 'SELECTION':
      return '☑';
    case 'TEXT_CHECK':
      return 'T';
    case 'ELEMENT_VALUE_CHECK':
      return '≡';
    case 'LOCAL_STORAGE_SEARCH':
      return '▤';
    case 'SESSION_STORAGE_SEARCH':
      return '▤';
    case 'COOKIE_SEARCH':
      return '◉';
    case 'EXPLICIT_WAIT':
      return '◷';
    case 'DOWNLOADED_FILE_CHECK':
      return '↓';
    case 'DOWNLOADED_DOCUMENT_TEXT_CHECK':
      return '▧';
    case 'VIEWPORT_MOVE':
      return '↕';
    case 'COORDINATE_CLICK':
      return '↖';
    case 'RESIZE_VIEWPORT':
      return '▣';
    default:
      return '';
  }
}

export function locatorIcon(locatorType: string): string {
  if (locatorType === '-') {
    return 'deployed_code';
  }

  return locatorType === 'XPATH' ? 'code' : 'css';
}

export function nodeSummaryIcon(
  node: ElementPaletteItem & { action: { detailsType: ActionDetailsType | null } },
): string {
  return node.locatorType === '-'
    ? actionTypeIcon(node.action.detailsType)
    : locatorIcon(node.locatorType);
}

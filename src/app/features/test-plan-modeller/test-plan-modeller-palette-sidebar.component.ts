import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ClrVerticalNavModule } from '@clr/angular';
import { ClrAlertModule } from '@clr/angular';
import { FExternalItem, FExternalItemPreview } from '@foblex/flow';
import {
  LucideArrowUpDown,
  LucideBox,
  LucideCalendar,
  LucideCalendarClock,
  LucideCalendarRange,
  LucideChevronDown,
  LucideCircleHelp,
  LucideCircle,
  LucideClock,
  LucideCookie,
  LucideClipboardCheck,
  LucideDatabase,
  LucideDatabaseSearch,
  LucideDynamicIcon,
  LucideExternalLink,
  LucideFileCheck,
  LucideFileSearch,
  LucideHardDriveUpload,
  LucideKeyboard,
  LucideListChecks,
  LucideListFilter,
  LucideMousePointerClick,
  LucideMemoryStick,
  LucidePackage,
  LucidePalette,
  LucideRatio,
  LucideRectangleEllipsis,
  LucideRefreshCw,
  LucideScanText,
  LucideSettings2,
  LucideSquareMousePointer,
  LucideSquareCheck,
  LucideTimer,
  LucideType,
  provideLucideIcons,
} from '@lucide/angular';
import type { ActionDetailsType } from '../../generated/hateoas/types.gen';
import type { ElementPaletteItem } from './test-plan-modeller.service';

const actionIcons: Partial<Record<ActionDetailsType, string>> = {
  CHECK_EXISTENCE: 'clipboard-check',
  CLICK: 'mouse-pointer-click',
  TYPING: 'keyboard',
  SWITCH_WEBSITE: 'external-link',
  SELECTION: 'list-checks',
  TEXT_CHECK: 'type',
  ELEMENT_VALUE_CHECK: 'list-filter',
  LOCAL_STORAGE_SEARCH: 'database-search',
  SESSION_STORAGE_SEARCH: 'memory-stick',
  COOKIE_SEARCH: 'cookie',
  EXPLICIT_WAIT: 'timer',
  DOWNLOADED_FILE_CHECK: 'file-check',
  DOWNLOADED_DOCUMENT_TEXT_CHECK: 'file-search',
  VIEWPORT_MOVE: 'arrow-up-down',
  COORDINATE_CLICK: 'mouse-pointer-click',
  RESIZE_VIEWPORT: 'ratio',
};

const elementIcons: Record<string, string> = {
  SELECT: 'chevron-down',
  RADIO: 'circle',
  CHECKBOX: 'square-check',
  RANGE: 'settings-2',
  TEXT: 'scan-text',
  INPUT: 'rectangle-ellipsis',
  BUTTON: 'square-mouse-pointer',
  FILEUPLOAD: 'hard-drive-upload',
  DATEPICKER: 'calendar',
  DATETIMEPICKER: 'calendar-clock',
  TIME: 'clock',
  WEEK: 'calendar-range',
  COLORPICKER: 'palette',
};

@Component({
  selector: 'app-test-plan-modeller-palette-sidebar',
  imports: [ClrVerticalNavModule, ClrAlertModule, FExternalItem, FExternalItemPreview, LucideDynamicIcon, LucideRefreshCw],
  providers: [provideLucideIcons(
    LucideArrowUpDown,
    LucideBox,
    LucideCalendar,
    LucideCalendarClock,
    LucideCalendarRange,
    LucideChevronDown,
    LucideClipboardCheck,
    LucideCircleHelp,
    LucideCircle,
    LucideClock,
    LucideCookie,
    LucideDatabase,
    LucideDatabaseSearch,
    LucideExternalLink,
    LucideFileCheck,
    LucideFileSearch,
    LucideHardDriveUpload,
    LucideKeyboard,
    LucideListChecks,
    LucideListFilter,
    LucideMousePointerClick,
    LucideMemoryStick,
    LucidePackage,
    LucidePalette,
    LucideRatio,
    LucideRectangleEllipsis,
    LucideScanText,
    LucideTimer,
    LucideType,
    LucideSettings2,
    LucideSquareCheck,
    LucideSquareMousePointer,
  )],
  templateUrl: './test-plan-modeller-palette-sidebar.component.html',
  styleUrl: '../../view/modeller/live-modeller.css',
  styles: [':host { display: contents; }'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TestPlanModellerPaletteSidebarComponent {
  protected actionIcon(actionType: ActionDetailsType | null): string {
    return actionType ? actionIcons[actionType] ?? 'circle-help' : 'circle-help';
  }
  protected elementIcon(elementType: string): string {
    return elementIcons[elementType] ?? 'box';
  }
  readonly utilityItems = input.required<readonly ElementPaletteItem[]>();
  readonly elementItems = input.required<ElementPaletteItem[]>();
  readonly loading = input.required<boolean>();
  readonly catalogueError = input.required<string | null>();
  readonly contextReady = input.required<boolean>();
  readonly reload = output<void>();
}

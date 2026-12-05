import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  OnDestroy,
  output,
} from '@angular/core';
import { FFlowModule } from '@foblex/flow';
import { ClrIfOpen } from '@clr/angular/popover/common';
import { ClrSignpost, ClrSignpostModule } from '@clr/angular/popover/signpost';
import { ClarityIcons, ClrIcon, infoCircleIcon } from '@clr/angular/icon';
import { ClrFormsModule } from '@clr/angular/forms';
import { FormsModule } from '@angular/forms';
import type { ActionDetailsType, TestDataSet } from '../../generated/hateoas/types.gen';
import { actionTypeLabel } from './test-plan-modeller-action-labels';
import {
  TestPlanModellerService,
  type ElementFlowNode,
} from './test-plan-modeller.service';
import { TestPlanActionEditorComponent } from './test-plan-action-editor.component';
import { getActionValidation } from './test-plan-action-validity';

@Component({
  selector: 'app-test-plan-action-node',
  imports: [FFlowModule, ClrIcon, ClrFormsModule, FormsModule, ClrSignpostModule, ClrIfOpen, TestPlanActionEditorComponent],
  templateUrl: './test-plan-action-node.component.html',
  styleUrl: '../../view/modeller/live-modeller.css',
  host: {
    '[class.node-valid]': 'actionValidation().valid',
    '[class.node-invalid]': '!actionValidation().valid',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TestPlanActionNodeComponent implements OnDestroy {
  private readonly graph = inject(TestPlanModellerService);
  protected readonly actionTypeLabel = actionTypeLabel;
  protected elementDetailsOpen = false;
  private closeDetailsTimer: ReturnType<typeof setTimeout> | undefined;

  readonly node = input.required<ElementFlowNode>();
  readonly testDataSets = input.required<TestDataSet[]>();
  readonly testDataLoading = input.required<boolean>();
  readonly testDataError = input.required<string | null>();
  readonly deleteNode = output<string>();

  protected actionValidation() {
    return getActionValidation(this.node());
  }

  constructor() {
    ClarityIcons.addIcons(infoCircleIcon);
  }

  protected showElementDetails(signpost: ClrSignpost, event: Event): void {
    this.cancelElementDetailsClose();
    if (this.elementDetailsOpen) return;

    const trigger = event.currentTarget;
    if (!(trigger instanceof HTMLElement)) return;

    const bounds = trigger.getBoundingClientRect();
    signpost.openAtPoint(
      { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 },
      trigger,
    );
  }

  protected scheduleElementDetailsClose(): void {
    this.cancelElementDetailsClose();
    this.closeDetailsTimer = setTimeout(() => {
      this.closeDetailsTimer = undefined;
      this.elementDetailsOpen = false;
    }, 160);
  }

  protected cancelElementDetailsClose(): void {
    if (this.closeDetailsTimer !== undefined) {
      clearTimeout(this.closeDetailsTimer);
      this.closeDetailsTimer = undefined;
    }
  }

  ngOnDestroy(): void {
    this.cancelElementDetailsClose();
  }

  protected onNodeLabelChange(label: string): void {
    this.graph.updateNodeLabel(this.node().id, label);
  }

  protected selectableActionTypes(): readonly ActionDetailsType[] {
    const node = this.node();
    if (node.defaultActionType) return [node.defaultActionType];

    return this.graph.actionTypes.filter(
      (actionType) =>
        actionType !== 'LOCAL_STORAGE_SEARCH' &&
        actionType !== 'SESSION_STORAGE_SEARCH' &&
        actionType !== 'COOKIE_SEARCH' &&
        actionType !== 'EXPLICIT_WAIT' &&
        actionType !== 'DOWNLOADED_FILE_CHECK' &&
        actionType !== 'DOWNLOADED_DOCUMENT_TEXT_CHECK' &&
        actionType !== 'VIEWPORT_MOVE' &&
        actionType !== 'COORDINATE_CLICK' &&
        actionType !== 'RESIZE_VIEWPORT',
    );
  }

  protected onActionTypeChange(selectedValue: string): void {
    const selectedType = this.selectableActionTypes().find(
      (actionType) => actionType === selectedValue,
    );

    if (selectedType) {
      this.graph.updateActionType(this.node().id, selectedType);
      return;
    }

    if (selectedValue === '' && !this.node().defaultActionType) {
      this.graph.updateActionType(this.node().id, null);
    }
  }

  protected removeFromGroup(): void {
    this.graph.ungroupNode(this.node().id);
  }
}

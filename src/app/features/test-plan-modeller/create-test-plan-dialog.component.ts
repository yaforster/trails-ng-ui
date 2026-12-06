import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ClrInputModule, ClrModalModule } from '@clr/angular';
import { ClrAlertModule } from '@clr/angular';

@Component({
  selector: 'app-create-test-plan-dialog',
  imports: [ClrInputModule, ClrModalModule, ClrAlertModule],
  templateUrl: './create-test-plan-dialog.component.html',
  styleUrl: '../../view/modeller/live-modeller.css',
  styles: [':host { display: contents; }'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CreateTestPlanDialogComponent {
  readonly open = input.required<boolean>();
  readonly loading = input.required<boolean>();
  readonly name = input.required<string>();
  readonly error = input.required<string | null>();
  readonly openChange = output<boolean>();
  readonly nameChange = output<string>();
  readonly close = output<void>();
  readonly create = output<void>();

  protected nameValid(): boolean { return this.name().trim().length > 0; }
  protected onNameInput(event: Event): void {
    this.nameChange.emit(event.target instanceof HTMLInputElement ? event.target.value : '');
  }
  protected onOpenChange(open: boolean): void {
    if (this.loading()) return;
    this.openChange.emit(open);
    if (!open) this.close.emit();
  }
}

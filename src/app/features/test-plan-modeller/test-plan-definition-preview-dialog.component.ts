import { ChangeDetectionStrategy, Component, effect, input, output, signal } from '@angular/core';
import { ClrModalModule } from '@clr/angular';
import { ClrAlertModule } from '@clr/angular';

@Component({
  selector: 'app-test-plan-definition-preview-dialog',
  imports: [ClrModalModule, ClrAlertModule],
  templateUrl: './test-plan-definition-preview-dialog.component.html',
  styleUrl: '../../view/modeller/live-modeller.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TestPlanDefinitionPreviewDialogComponent {
  readonly open = input.required<boolean>();
  readonly definitionJson = input.required<string>();
  readonly downloadFileName = input.required<string>();
  readonly importError = input.required<string | null>();
  readonly close = output<void>();
  readonly draftChange = output<void>();
  readonly importDefinition = output<string>();
  protected readonly draft = signal('');
  protected readonly error = signal('');

  constructor() {
    effect(() => {
      if (this.open()) {
        this.draft.set(this.definitionJson());
        this.error.set('');
      }
    });
  }

  protected updateDraft(event: Event): void {
    const textarea = event.target instanceof HTMLTextAreaElement ? event.target : null;
    this.draft.set(textarea?.value ?? '');
    this.draftChange.emit();
  }

  protected async copy(): Promise<void> {
    try { await navigator.clipboard.writeText(this.draft()); this.error.set(''); }
    catch { this.error.set('Clipboard access is unavailable in this browser.'); }
  }

  protected async paste(): Promise<void> {
    try { this.draft.set(await navigator.clipboard.readText()); this.error.set(''); this.draftChange.emit(); }
    catch { this.error.set('Clipboard access is unavailable in this browser.'); }
  }

  protected download(): void {
    const file = new Blob([this.draft()], { type: 'application/json' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = this.downloadFileName();
    link.click();
    URL.revokeObjectURL(url);
  }

  protected readFile(event: Event): void {
    const file = (event.target as HTMLInputElement | null)?.files?.[0];
    if (!file) return;
    void file.text().then(value => {
      this.draft.set(value);
      this.error.set('');
      this.draftChange.emit();
    }).catch(() => this.error.set('The selected JSON file could not be read.'));
  }

  protected import(): void { this.importDefinition.emit(this.draft()); }
}

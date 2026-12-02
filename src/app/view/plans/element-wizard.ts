import { Component, computed, inject, output, signal } from '@angular/core';
import { ClrWizardModule } from '@clr/angular/wizard';
import { ClarityIcons, ClrIcon, refreshIcon } from '@clr/angular/icon';
import { ElementType, LocatorType, type ElementType as ElementTypeValue, type LocatorType as LocatorTypeValue } from '../../generated/hateoas/types.gen';
import { DataManagement } from '../../services/data-management';
import { ElementCreation } from '../../services/element-creation';
import { ApiFailure } from '../../services/api-transport';

type Choice = { id: number; label?: string; name?: string; retired?: boolean };

ClarityIcons.addIcons(refreshIcon);

@Component({
  selector: 'app-element-wizard',
  imports: [ClrWizardModule, ClrIcon],
  templateUrl: './element-wizard.html',
  styleUrl: './element-wizard.css',
})
export class ElementWizard {
  private readonly catalogue = inject(DataManagement);
  private readonly creation = inject(ElementCreation);
  private stageRequest = 0;
  private opener?: HTMLElement;
  readonly completed = output<void>();
  readonly opened = signal(false);
  readonly step = signal(0);
  readonly applications = signal<Choice[]>([]);
  readonly stages = signal<Choice[]>([]);
  readonly application = signal<number | null>(null);
  readonly stage = signal<number | null>(null);
  readonly types = Object.values(ElementType);
  readonly locatorTypes = Object.values(LocatorType);
  readonly type = signal<ElementTypeValue | ''>('');
  readonly locatorType = signal<LocatorTypeValue>(LocatorType.CSS);
  readonly locator = signal('');
  readonly label = signal('');
  readonly screenshot = signal<File | null>(null);
  readonly createdUploadLink = signal('');
  readonly createdId = signal<number | null>(null);
  readonly busy = signal(false);
  readonly loadingStages = signal(false);
  readonly error = signal('');
  readonly contextValid = computed(() => !!this.application() && !!this.stage() && !this.loadingStages());
  readonly locatorValid = computed(() => !!this.type() && !!this.locator().trim());
  readonly labelValid = computed(() => !!this.label().trim());

  async open(application: number, stage: number, opener: HTMLElement): Promise<void> {
    this.reset();
    this.opener = opener;
    this.opened.set(true);
    this.busy.set(true);
    try {
      const applications = await this.catalogue.applications() as Choice[];
      if (!this.opened()) return;
      this.applications.set(applications.filter(item => item.retired !== true));
      await this.selectApplication(application, stage);
    } catch {
      this.error.set('Applications could not be loaded. Please try again.');
    } finally { this.busy.set(false); }
  }

  async retryContext(): Promise<void> {
    const application = this.application();
    const stage = this.stage();
    this.busy.set(true);
    try {
      const applications = await this.catalogue.applications() as Choice[];
      this.applications.set(applications.filter(item => item.retired !== true));
      if (application) await this.selectApplication(application, stage ?? undefined);
    } catch {
      this.error.set('Applications could not be loaded. Please try again.');
    } finally { this.busy.set(false); }
  }

  async selectApplication(application: number, selectedStage?: number): Promise<void> {
    const request = ++this.stageRequest;
    this.application.set(application || null);
    this.stage.set(null);
    this.stages.set([]);
    if (!application) return;
    this.loadingStages.set(true);
    try {
      const stages = await this.catalogue.stages(application) as Choice[];
      if (request !== this.stageRequest) return;
      const active = stages.filter(item => item.retired !== true);
      this.stages.set(active);
      if (active.some(item => item.id === selectedStage)) this.stage.set(selectedStage!);
    } catch {
      if (request === this.stageRequest) this.error.set('Stages could not be loaded. Please try again.');
    } finally {
      if (request === this.stageRequest) this.loadingStages.set(false);
    }
  }

  selectScreenshot(event: Event): void {
    this.screenshot.set((event.target as HTMLInputElement).files?.item(0) ?? null);
  }

  async submit(): Promise<void> {
    if (this.busy() || !this.application() || !this.stage() || !this.type() || !this.label().trim() || !this.locator().trim()) return;
    this.busy.set(true);
    try {
      if (!this.createdId()) {
        const element = await this.creation.create(this.application()!, this.stage()!, {
          type: this.type() as ElementTypeValue, locatorType: this.locatorType(),
          locatorString: this.locator().trim(), label: this.label().trim(),
        });
        this.createdId.set(element.id!);
        this.createdUploadLink.set(element._links?.['uploadScreenshot']?.href ?? '');
      }
      if (this.screenshot()) {
        if (!this.createdUploadLink()) throw new Error('The element was created, but the service did not provide a screenshot upload link.');
        await this.creation.upload(this.createdUploadLink(), this.screenshot()!);
      }
      this.busy.set(false);
      this.close();
    } catch (error) {
      const detail = error instanceof ApiFailure && error.violations.length
        ? error.violations.map(item => item.message).join(' ') : error instanceof Error ? error.message : 'Please try again.';
      this.error.set(this.createdId() ? `Element #${this.createdId()} was created. Screenshot upload failed. ${detail}` : `The element could not be created. ${detail}`);
    } finally { this.busy.set(false); }
  }

  close(): void {
    if (this.busy()) return;
    if (this.createdId()) this.completed.emit();
    this.reset();
    requestAnimationFrame(() => this.opener?.focus());
  }

  private reset(): void {
    this.stageRequest++;
    this.opened.set(false); this.step.set(0); this.applications.set([]); this.stages.set([]);
    this.application.set(null); this.stage.set(null); this.type.set(''); this.locatorType.set(LocatorType.CSS);
    this.locator.set(''); this.label.set(''); this.screenshot.set(null); this.createdId.set(null);
    this.createdUploadLink.set(''); this.error.set(''); this.loadingStages.set(false); this.busy.set(false);
  }
}

import { Component, computed, inject, output, signal } from '@angular/core';
import { ClrWizardModule } from '@clr/angular/wizard';
import { ClrAlertModule } from '@clr/angular';
import { ClarityIcons, ClrIcon, refreshIcon } from '@clr/angular/icon';
import { ElementType, LocatorType, type ElementType as ElementTypeValue, type LocatorType as LocatorTypeValue } from '../../generated/hateoas/types.gen';
import { CatalogueWorkspace, type CatalogueRow } from '../../services/catalogue-workspace';
import { ElementCreation } from '../../services/element-creation';
import { ApiFailure } from '../../services/api-transport';
import { LocatorMetadata } from '../../services/locator-metadata';

ClarityIcons.addIcons(refreshIcon);

@Component({
  selector: 'app-element-wizard',
  imports: [ClrWizardModule, ClrIcon, ClrAlertModule],
  templateUrl: './element-wizard.html',
  styleUrl: './element-wizard.css',
})
export class ElementWizard {
  private readonly catalogue = inject(CatalogueWorkspace);
  private readonly creation = inject(ElementCreation);
  private contextRequest = 0;
  private operationRequest = 0;
  private creationRequest?: AbortController;
  private opener?: HTMLElement;
  readonly completed = output<void>();
  readonly opened = signal(false);
  readonly step = signal(0);
  readonly applications = signal<CatalogueRow[]>([]);
  readonly stages = signal<CatalogueRow[]>([]);
  readonly application = signal<number | null>(null);
  readonly stage = signal<number | null>(null);
  readonly types = Object.values(ElementType);
  private readonly locatorMetadata = inject(LocatorMetadata);
  get locatorTypes(): LocatorTypeValue[] { return this.locatorMetadata.types(); }
  readonly type = signal<ElementTypeValue | ''>('');
  readonly locatorType = signal<LocatorTypeValue>(LocatorType.CSS);
  readonly locator = signal('');
  readonly label = signal('');
  readonly screenshot = signal<File | null>(null);
  readonly createdUploadLink = signal('');
  readonly createdId = signal<number | null>(null);
  readonly busy = signal(false);
  readonly loadingStages = signal(false);
  readonly loadingCreationLink = signal(false);
  readonly creationHref = signal('');
  readonly error = signal('');
  readonly contextValid = computed(() => !!this.application() && !!this.stage() && !!this.creationHref() &&
    !this.loadingStages() && !this.loadingCreationLink());
  readonly locatorValid = computed(() => !!this.type() && !!this.locator().trim());
  readonly labelValid = computed(() => !!this.label().trim());

  async open(application: number, stage: number, opener: HTMLElement, creationHref = ''): Promise<void> {
    this.reset();
    const request = ++this.operationRequest;
    this.opener = opener;
    this.opened.set(true);
    this.busy.set(true);
    try {
      this.applications.set(await this.catalogue.applicationOptions());
      if (!this.isCurrentOperation(request)) return;
      await this.selectApplication(application, stage, creationHref);
    } catch {
      if (this.isCurrentOperation(request)) this.error.set('Applications could not be loaded. Please try again.');
    } finally {
      if (this.isCurrentOperation(request)) this.busy.set(false);
    }
  }

  async retryContext(): Promise<void> {
    const request = ++this.operationRequest;
    const application = this.application();
    const stage = this.stage();
    this.busy.set(true);
    try {
      this.applications.set(await this.catalogue.applicationOptions());
      if (!this.isCurrentOperation(request)) return;
      if (application) await this.selectApplication(application, stage ?? undefined);
    } catch {
      if (this.isCurrentOperation(request)) this.error.set('Applications could not be loaded. Please try again.');
    } finally {
      if (this.isCurrentOperation(request)) this.busy.set(false);
    }
  }

  async selectApplication(application: number, selectedStage?: number, initialCreationHref = ''): Promise<void> {
    const request = ++this.contextRequest;
    this.creationRequest?.abort();
    this.application.set(application || null);
    this.stage.set(null);
    this.stages.set([]);
    this.creationHref.set('');
    this.loadingCreationLink.set(false);
    this.error.set('');
    if (!application) return;
    this.loadingStages.set(true);
    try {
      const activeStages = await this.catalogue.stageOptions(application);
      if (!this.isCurrentContextRequest(request)) return;
      this.stages.set(activeStages);
      const chosenStage = activeStages.find(item => item.id === selectedStage);
      this.loadingStages.set(false);
      if (chosenStage) await this.selectStage(chosenStage.id, initialCreationHref);
    } catch {
      if (this.isCurrentContextRequest(request)) this.error.set('Stages could not be loaded. Please try again.');
    } finally {
      if (this.isCurrentContextRequest(request)) this.loadingStages.set(false);
    }
  }

  async selectStage(stage: number | null, initialCreationHref = ''): Promise<void> {
    const request = ++this.contextRequest;
    this.creationRequest?.abort();
    this.stage.set(stage);
    this.creationHref.set('');
    this.error.set('');
    const application = this.application();
    if (!application || !stage) {
      this.loadingCreationLink.set(false);
      return;
    }

    const lookup = new AbortController();
    this.creationRequest = lookup;
    this.loadingCreationLink.set(true);
    try {
      const href = initialCreationHref || await this.creation.creationLink(application, stage, lookup.signal);
      if (!lookup.signal.aborted && this.isCurrentContextRequest(request)) this.creationHref.set(href);
    } catch {
      if (!lookup.signal.aborted && this.isCurrentContextRequest(request)) {
        this.error.set('Element creation is unavailable for this stage.');
      }
    } finally {
      if (!lookup.signal.aborted && this.isCurrentContextRequest(request)) this.loadingCreationLink.set(false);
    }
  }

  selectScreenshot(event: Event): void {
    this.screenshot.set((event.target as HTMLInputElement).files?.item(0) ?? null);
  }

  async submit(): Promise<void> {
    if (this.busy() || !this.application() || !this.stage() || !this.creationHref() || !this.type() || !this.label().trim() || !this.locator().trim()) return;
    this.busy.set(true);
    try {
      if (!this.createdId()) {
        const element = await this.creation.create(this.creationHref(), {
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
    this.contextRequest++;
    this.operationRequest++;
    this.creationRequest?.abort();
    this.creationRequest = undefined;
    this.opened.set(false); this.step.set(0); this.applications.set([]); this.stages.set([]);
    this.application.set(null); this.stage.set(null); this.type.set(''); this.locatorType.set(LocatorType.CSS);
    this.locator.set(''); this.label.set(''); this.screenshot.set(null); this.createdId.set(null);
    this.createdUploadLink.set(''); this.error.set(''); this.loadingStages.set(false); this.busy.set(false);
  }

  private isCurrentContextRequest(request: number): boolean {
    return request === this.contextRequest && this.opened();
  }

  private isCurrentOperation(request: number): boolean {
    return request === this.operationRequest && this.opened();
  }
}

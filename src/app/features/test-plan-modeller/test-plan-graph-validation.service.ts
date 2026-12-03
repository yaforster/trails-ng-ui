import { inject, Injectable, signal } from '@angular/core';
import type { Capability, ListCapabilitiesData } from '../../generated/hateoas/types.gen';
import { ApiTransport } from '../../services/api-transport';
import {
  validateTestPlanActionGraph,
  type TestPlanActionGraphNode,
} from './test-plan-action-graph-validator';

const capabilitiesEndpoint = '/api/capabilities' satisfies ListCapabilitiesData['url'];

@Injectable({ providedIn: 'root' })
export class TestPlanGraphValidationService {
  private readonly api = inject(ApiTransport);
  private readonly limits = signal<{ actions: number; paths: number; occurrences: number } | null>(null);

  async loadServerLimits(): Promise<void> {
    const response = await this.api.request<Capability[]>({ path: capabilitiesEndpoint, anonymous: true });
    const values = new Map(response.data.map(capability => [capability.name, Number(capability.value)]));
    const actions = values.get('TEST_PLAN_MAXIMUM_ACTIONS');
    const paths = values.get('TEST_PLAN_MAXIMUM_PATHS');
    const occurrences = values.get('TEST_PLAN_MAXIMUM_ACTION_OCCURRENCES');
    if (!this.isPositiveLimit(actions) || !this.isPositiveLimit(paths) || !this.isPositiveLimit(occurrences)) {
      throw new Error('The server did not provide valid test plan limits.');
    }
    this.limits.set({ actions, paths, occurrences });
  }

  validationError(actions: readonly TestPlanActionGraphNode[]): string | null {
    const limits = this.limits();
    if (!limits) return 'Server execution graph limits are unavailable. Reload service metadata before saving.';
    return validateTestPlanActionGraph(actions, {
      maximumActions: limits.actions,
      maximumPaths: limits.paths,
      maximumActionOccurrences: limits.occurrences,
    }).message;
  }

  private isPositiveLimit(value: number | undefined): value is number {
    return value !== undefined && Number.isSafeInteger(value) && value > 0;
  }
}

import { inject, Injectable } from '@angular/core';
import type {
  Action, ActionDefinition, CreateNewTestPlanData, Element, GetActionsData, GetTestPlanData,
  PersistedTestPlan, TestDataSet, TestPlanDefinition,
} from '../generated/hateoas/types.gen';
import { DataManagement } from './data-management';
import { ApiTransport } from './api-transport';

const testPlanCollection = '/api/applications/{applicationId}/stages/{stageId}/testPlans' satisfies CreateNewTestPlanData['url'];
const testPlanEndpoint = '/api/applications/{applicationId}/stages/{stageId}/testPlans/{testPlanId}' satisfies GetTestPlanData['url'];
const testPlanActions = '/api/applications/{applicationId}/stages/{stageId}/testPlans/{testPlanId}/actions' satisfies GetActionsData['url'];

interface Page<T> { items?: T[]; totalPages?: number }

export interface ModellerResources {
  elements: Element[];
  testDataSets: TestDataSet[];
}

@Injectable({ providedIn: 'root' })
export class TestPlanModellerWorkspace {
  private readonly data = inject(DataManagement);
  private readonly api = inject(ApiTransport);

  async load(applicationId: number, stageId: number): Promise<ModellerResources> {
    const [elements, testDataSets] = await Promise.all([
      this.data.elements(applicationId, stageId),
      this.data.testData(),
    ]);
    return {
      elements: elements.filter(element => element.retired !== true),
      testDataSets: testDataSets.filter(testDataSet => testDataSet.retired !== true),
    };
  }

  async create(applicationId: number, stageId: number, definition: TestPlanDefinition): Promise<PersistedTestPlan> {
    this.requireValidContext(applicationId, stageId);
    const response = await this.api.request<PersistedTestPlan>({
      path: this.collectionPath(applicationId, stageId),
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(definition),
    });
    return response.data;
  }

  async loadDefinition(applicationId: number, stageId: number, testPlanId: number): Promise<TestPlanDefinition> {
    this.requireValidContext(applicationId, stageId);
    this.requireResourceId(testPlanId);
    const planResponse = await this.api.request<PersistedTestPlan>({
      path: testPlanEndpoint.replace('{applicationId}', String(applicationId))
        .replace('{stageId}', String(stageId)).replace('{testPlanId}', String(testPlanId)) + '?includeRetired=true',
    });
    const actions = await this.loadActions(applicationId, stageId, testPlanId);
    if (actions.some(action => !Number.isSafeInteger(action.referenceID) || !action.details)) {
      throw new Error('The saved test plan has an incomplete action definition.');
    }
    return {
      label: planResponse.data.label,
      groups: planResponse.data.groups,
      testSteps: actions as ActionDefinition[],
    };
  }

  private async loadActions(applicationId: number, stageId: number, testPlanId: number): Promise<Action[]> {
    const resource = testPlanActions.replace('{applicationId}', String(applicationId))
      .replace('{stageId}', String(stageId)).replace('{testPlanId}', String(testPlanId));
    const actions: Action[] = [];
    for (let page = 0; ; page++) {
      const response = await this.api.request<Page<Action>>({
        path: `${resource}?${new URLSearchParams({ page: String(page), size: '100' })}`,
      });
      const totalPages = response.data.totalPages;
      if (!Array.isArray(response.data.items) || !Number.isSafeInteger(totalPages) || totalPages === undefined ||
          totalPages < 0 || totalPages === 0 && response.data.items.length > 0 || page >= totalPages && totalPages > 0) {
        throw new Error('The server returned an invalid test plan action page.');
      }
      actions.push(...response.data.items);
      if (totalPages === 0 || page + 1 >= totalPages) return actions;
    }
  }

  private collectionPath(applicationId: number, stageId: number): string {
    return testPlanCollection.replace('{applicationId}', String(applicationId))
      .replace('{stageId}', String(stageId));
  }

  private requireValidContext(applicationId: number, stageId: number): void {
    this.requireResourceId(applicationId);
    this.requireResourceId(stageId);
  }

  private requireResourceId(id: number): void {
    if (!Number.isSafeInteger(id) || id < 1) throw new Error('A valid test plan resource ID is required.');
  }
}

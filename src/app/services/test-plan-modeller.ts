import { inject, Injectable } from '@angular/core';
import type {
  Action, CreateNewTestPlanData, Element, GetTestPlanData, PagedTestPlans,
  PersistedTestPlan, TestDataSet, TestPlanDefinition,
} from '../generated/hateoas/types.gen';
import { DataManagement } from './data-management';
import { ApiFailure, ApiTransport } from './api-transport';
import { mapStoredActionsToDefinitions } from './test-plan-action-reference.mapper';

const testPlanCollection = '/api/applications/{applicationId}/stages/{stageId}/testPlans' satisfies CreateNewTestPlanData['url'];
const testPlanEndpoint = '/api/applications/{applicationId}/stages/{stageId}/testPlans/{testPlanId}' satisfies GetTestPlanData['url'];
interface Page<T> { items?: T[]; totalPages?: number }
const ACTION_PAGE_SIZE = 100;

@Injectable({ providedIn: 'root' })
export class TestPlanModellerWorkspace {
  private readonly data = inject(DataManagement);
  private readonly api = inject(ApiTransport);

  async loadElements(applicationId: number, stageId: number): Promise<Element[]> {
    const elements = await this.data.elements(applicationId, stageId);
    return elements.filter(element => element.retired !== true);
  }

  async loadTestDataSets(): Promise<TestDataSet[]> {
    const testDataSets = await this.data.testData();
    return testDataSets.filter(testDataSet => testDataSet.retired !== true);
  }

  async create(applicationId: number, stageId: number, definition: TestPlanDefinition): Promise<PersistedTestPlan> {
    this.requireValidContext(applicationId, stageId);
    const href = await this.creationLink(applicationId, stageId);
    const response = await this.api.request<PersistedTestPlan>({
      href,
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(definition),
    });
    return response.data;
  }

  private async creationLink(applicationId: number, stageId: number): Promise<string> {
    const path = `${this.collectionPath(applicationId, stageId)}?page=0&size=1`;
    const {data} = await this.api.request<PagedTestPlans>({path});
    const link = data._links?.['create'];
    if (!link?.href || (link.method && link.method.toUpperCase() !== 'PUT')) {
      throw new Error('The server does not offer a create operation for test plans in this stage.');
    }
    return link.href;
  }

  async loadDefinition(applicationId: number, stageId: number, testPlanId: number): Promise<TestPlanDefinition> {
    this.requireValidContext(applicationId, stageId);
    this.requireResourceId(testPlanId);
    const planResponse = await this.api.request<PersistedTestPlan>({
      path: testPlanEndpoint.replace('{applicationId}', String(applicationId))
        .replace('{stageId}', String(stageId)).replace('{testPlanId}', String(testPlanId)) + '?includeRetired=true',
    });
    const actions = await this.loadActions(planResponse.data);
    if (actions.some(action => !Number.isSafeInteger(action.referenceID) || !action.details)) {
      throw new Error('The saved test plan has an incomplete action definition.');
    }
    return {
      label: planResponse.data.label,
      groups: planResponse.data.groups,
      testSteps: mapStoredActionsToDefinitions(actions),
      tagIds: (planResponse.data.tags ?? []).map(tag => tag.id),
    };
  }

  private async loadActions(testPlan: PersistedTestPlan): Promise<Action[]> {
    const actionsHref = testPlan._links?.['steps']?.href;
    if (!actionsHref) throw new Error('The saved test plan does not expose its actions link.');

    const actions: Action[] = [];
    for (let page = 0; ; page++) {
      const response = await this.loadActionPage(actionsHref, page);
      const totalPages = response.data.totalPages;
      if (!Array.isArray(response.data.items) || !Number.isSafeInteger(totalPages) || totalPages === undefined ||
          totalPages < 0 || totalPages === 0 && response.data.items.length > 0 || page >= totalPages && totalPages > 0) {
        throw new Error('The server returned an invalid test plan action page.');
      }
      actions.push(...response.data.items);
      if (totalPages === 0 || page + 1 >= totalPages) return actions;
    }
  }

  private async loadActionPage(href: string, page: number): Promise<{ data: Page<Action> }> {
    try {
      return await this.api.request<Page<Action>>({ href: this.pageHref(href, page) });
    } catch (error) {
      // Some deployed SDK versions answer 404 for the first page of an empty action collection.
      if (page === 0 && error instanceof ApiFailure && error.status === 404) {
        return { data: { items: [], totalPages: 0 } };
      }
      throw error;
    }
  }

  private pageHref(href: string, page: number): string {
    const url = new URL(href, 'http://placeholder.invalid');
    url.searchParams.set('page', String(page));
    if (!url.searchParams.has('size')) url.searchParams.set('size', String(ACTION_PAGE_SIZE));
    return url.origin === 'http://placeholder.invalid' ? `${url.pathname}${url.search}` : url.href;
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

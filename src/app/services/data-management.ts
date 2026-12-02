import { inject, Injectable } from '@angular/core';
import type {
  Application, Deployment, Element, PersistedTestRunResult, Stage, TestDataSet, TestPlan,
} from '../generated/hateoas/types.gen';
import type {
  ListApplicationsData, ListDeploymentsData, ListElementsData, ListStagesData,
  ListTestDataData, ListTestPlansData, ListTestRunsData,
} from '../generated/hateoas/types.gen';
import { ApiTransport } from './api-transport';

interface Page<T> {
  items?: T[];
  totalPages?: number;
}

const PAGE_SIZE = 100;
const endpoints = {
  applications: '/api/applications',
  stages: '/api/applications/{applicationId}/stages',
  elements: '/api/applications/{applicationId}/stages/{stageId}/elements',
  plans: '/api/applications/{applicationId}/stages/{stageId}/testPlans',
  deployments: '/api/applications/{applicationId}/stages/{stageId}/deployments',
  testData: '/api/test-data',
  testRuns: '/api/applications/{applicationId}/stages/{stageId}/testruns',
} satisfies {
  applications: ListApplicationsData['url'];
  stages: ListStagesData['url'];
  elements: ListElementsData['url'];
  plans: ListTestPlansData['url'];
  deployments: ListDeploymentsData['url'];
  testData: ListTestDataData['url'];
  testRuns: ListTestRunsData['url'];
};

function bindStageEndpoint(endpoint: string, applicationId: number, stageId: number): string {
  return endpoint.replace('{applicationId}', resourceId(applicationId)).replace('{stageId}', resourceId(stageId));
}

function bindApplicationEndpoint(endpoint: string, applicationId: number): string {
  return endpoint.replace('{applicationId}', resourceId(applicationId));
}

function resourceId(id: number): string {
  if (!Number.isSafeInteger(id) || id < 1) throw new Error('A valid catalogue resource ID is required.');
  return String(id);
}

@Injectable({ providedIn: 'root' })
export class DataManagement {
  private readonly api = inject(ApiTransport);

  applications(): Promise<Application[]> {
    return this.pages(endpoints.applications);
  }

  stages(applicationId: number): Promise<Stage[]> {
    return this.pages(bindApplicationEndpoint(endpoints.stages, applicationId));
  }

  elements(applicationId: number, stageId: number): Promise<Element[]> {
    return this.pages(bindStageEndpoint(endpoints.elements, applicationId, stageId), true);
  }

  plans(applicationId: number, stageId: number): Promise<TestPlan[]> {
    return this.pages(bindStageEndpoint(endpoints.plans, applicationId, stageId), true);
  }

  deployments(applicationId: number, stageId: number): Promise<Deployment[]> {
    return this.pages(bindStageEndpoint(endpoints.deployments, applicationId, stageId));
  }

  testData(): Promise<TestDataSet[]> {
    return this.pages(endpoints.testData, true);
  }

  testRuns(applicationId: number, stageId: number): Promise<PersistedTestRunResult[]> {
    return this.pages(bindStageEndpoint(endpoints.testRuns, applicationId, stageId));
  }

  private async pages<T>(resource: string, includeRetired = false): Promise<T[]> {
    const records: T[] = [];
    for (let page = 0; ; page++) {
      const response = await this.api.request<Page<T>>({
        path: this.pagePath(resource, page, includeRetired),
      });
      const pageData = response.data;
      const totalPages = pageData.totalPages;
      if (!Array.isArray(pageData.items) || !Number.isSafeInteger(totalPages) || totalPages! < 0 ||
          totalPages === 0 && pageData.items.length > 0 || totalPages! > 0 && page >= totalPages!) {
        throw new Error('The server returned an invalid catalogue page.');
      }
      records.push(...pageData.items);
      if (totalPages === 0 || page + 1 >= totalPages!) return records;
    }
  }

  private pagePath(resource: string, page: number, includeRetired: boolean): string {
    const query = new URLSearchParams({ page: String(page), size: String(PAGE_SIZE) });
    if (includeRetired) query.set('includeRetired', 'true');
    return `${resource}?${query.toString()}`;
  }
}

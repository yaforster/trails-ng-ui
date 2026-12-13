import { inject, Injectable } from '@angular/core';
import type {
  Application, Deployment, Element, Links, PersistedTestRunResult, Stage, TestDataSet, TestPlan,
} from '../generated/hateoas/types.gen';
import type {
  ListApplicationsData, ListDeploymentsData, ListElementsData, ListStagesData,
  ListTestDataData, ListTestPlansData, ListTestRunsData,
} from '../generated/hateoas/types.gen';
import { ApiTransport } from './api-transport';

interface Page<T> {
  items?: T[];
  totalPages?: number;
  _links?: Links;
}

export interface CataloguePage<T> {
  records: T[];
  creationHref: string | null;
}
export interface TagFilterRequest { tagIds: number[]; tagMatch: 'ANY' | 'ALL' }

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

  async applicationCatalogue(): Promise<CataloguePage<Application>> {
    return this.catalogue(endpoints.applications, true);
  }

  applications(): Promise<Application[]> {
    return this.applicationCatalogue().then(catalogue => catalogue.records);
  }

  async stageCatalogue(applicationId: number): Promise<CataloguePage<Stage>> {
    return this.catalogue(bindApplicationEndpoint(endpoints.stages, applicationId), true);
  }

  stages(applicationId: number): Promise<Stage[]> {
    return this.stageCatalogue(applicationId).then(catalogue => catalogue.records);
  }

  async elementCatalogue(applicationId: number, stageId: number): Promise<CataloguePage<Element>> {
    return this.catalogue(bindStageEndpoint(endpoints.elements, applicationId, stageId), true);
  }

  elements(applicationId: number, stageId: number): Promise<Element[]> {
    return this.elementCatalogue(applicationId, stageId).then(catalogue => catalogue.records);
  }

  async testPlanCatalogue(applicationId: number, stageId: number, tagFilter?: TagFilterRequest): Promise<CataloguePage<TestPlan>> {
    return this.catalogue(bindStageEndpoint(endpoints.plans, applicationId, stageId), true, tagFilter);
  }

  plans(applicationId: number, stageId: number): Promise<TestPlan[]> {
    return this.testPlanCatalogue(applicationId, stageId).then(catalogue => catalogue.records);
  }

  deployments(applicationId: number, stageId: number): Promise<CataloguePage<Deployment>> {
    return this.catalogue(bindStageEndpoint(endpoints.deployments, applicationId, stageId));
  }

  async testDataCatalogue(): Promise<CataloguePage<TestDataSet>> {
    return this.catalogue(endpoints.testData, true);
  }

  testData(): Promise<TestDataSet[]> {
    return this.testDataCatalogue().then(catalogue => catalogue.records);
  }

  testRuns(applicationId: number, stageId: number, tagFilter?: TagFilterRequest): Promise<PersistedTestRunResult[]> {
    return this.pages(bindStageEndpoint(endpoints.testRuns, applicationId, stageId), false, () => undefined, tagFilter);
  }

  private async pages<T>(
    resource: string,
    includeRetired = false,
    firstPageLoaded: (page: Page<T>) => void = () => undefined,
    tagFilter?: TagFilterRequest,
  ): Promise<T[]> {
    const records: T[] = [];
    for (let page = 0; ; page++) {
      const response = await this.api.request<Page<T>>({
        path: this.pagePath(resource, page, includeRetired, tagFilter),
      });
      const pageData = response.data;
      const totalPages = pageData.totalPages;
      if (!Array.isArray(pageData.items) || !Number.isSafeInteger(totalPages) || totalPages! < 0 ||
          totalPages === 0 && pageData.items.length > 0 || totalPages! > 0 && page >= totalPages!) {
        throw new Error('The server returned an invalid catalogue page.');
      }
      if (page === 0) firstPageLoaded(pageData);
      records.push(...pageData.items);
      if (totalPages === 0 || page + 1 >= totalPages!) return records;
    }
  }

  private async catalogue<T>(resource: string, includeRetired = false, tagFilter?: TagFilterRequest): Promise<CataloguePage<T>> {
    let creationHref: string | null = null;
    const records = await this.pages<T>(resource, includeRetired, page => {
      creationHref = this.advertisedCreationHref(page._links);
    }, tagFilter);
    return {records, creationHref};
  }

  private advertisedCreationHref(links: Links | undefined): string | null {
    const creation = links?.['create'];
    const compatibleMethod = !creation?.method || creation.method.toUpperCase() === 'PUT';
    return compatibleMethod && creation?.href?.trim()
      ? creation.href
      : null;
  }

  private pagePath(resource: string, page: number, includeRetired: boolean, tagFilter?: TagFilterRequest): string {
    const query = new URLSearchParams({ page: String(page), size: String(PAGE_SIZE) });
    if (includeRetired) query.set('includeRetired', 'true');
    for (const id of tagFilter?.tagIds ?? []) query.append('tagIds', String(id));
    if (tagFilter?.tagIds.length) query.set('tagMatch', tagFilter.tagMatch);
    return `${resource}?${query.toString()}`;
  }
}

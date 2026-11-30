import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import {
  listApplications, listDeployments, listElements, listStages, listTestData, listTestPlans, listTestRuns,
} from '../generated/hateoas/sdk.gen';
import { client } from '../generated/hateoas/client.gen';

type Page = { items?: unknown[]; totalPages?: number; page?: number };
const PAGE_SIZE = 100;

@Injectable({providedIn: 'root'})
export class DataManagement {
  constructor() {
    client.setConfig({
      httpClient: inject(HttpClient),
      baseUrl: 'http://localhost:8082',
      credentials: 'omit',
      redirect: 'error',
    });
  }

  private async all(load: (page: number) => Promise<{data?: Page; error?: unknown}>) {
    const result: unknown[] = [];
    for (let page = 0;; page++) {
      const response = await load(page);
      if (response.error || !response.data) throw response.error ?? new Error('Malformed API response');
      const items = response.data.items;
      if (!Array.isArray(items)) throw new Error('Malformed API response');
      result.push(...items);
      if (page + 1 >= (response.data.totalPages ?? page + 1)) return result;
    }
  }

  applications() {
    return this.all(page => listApplications({query: {page, size: PAGE_SIZE}}));
  }
  stages(applicationId: number) {
    return this.all(page => listStages({path: {applicationId}, query: {page, size: PAGE_SIZE}}));
  }
  elements(applicationId: number, stageId: number) {
    return this.all(page => listElements({path: {applicationId, stageId}, query: {page, size: PAGE_SIZE, includeRetired: true}}));
  }
  plans(applicationId: number, stageId: number) {
    return this.all(page => listTestPlans({path: {applicationId, stageId}, query: {page, size: PAGE_SIZE, includeRetired: true}}));
  }
  deployments(applicationId: number, stageId: number) {
    return this.all(page => listDeployments({path: {applicationId, stageId}, query: {page, size: PAGE_SIZE}}));
  }
  testData() {
    return this.all(page => listTestData({query: {page, size: PAGE_SIZE, includeRetired: true}}));
  }
  testRuns(applicationId: number, stageId: number) {
    return this.all(page => listTestRuns({path: {applicationId, stageId}, query: {page, size: PAGE_SIZE}}));
  }
}

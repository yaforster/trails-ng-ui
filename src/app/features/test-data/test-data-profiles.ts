import { inject, Injectable } from '@angular/core';
import type {
  GetTestDataData, TestDataEntry, TestDataSet, TestDataSetDefinition,
} from '../../generated/hateoas/types.gen';
import { ApiTransport } from '../../services/api-transport';

const profilePath = '/api/test-data/{testDataId}' satisfies GetTestDataData['url'];

export type TestDataProfile = TestDataSet & { id: number; values: TestDataEntry[] };

function isEntry(value: unknown): value is TestDataEntry {
  return value !== null && typeof value === 'object' &&
    'key' in value && typeof value.key === 'string' &&
    'value' in value && typeof value.value === 'string';
}

@Injectable({ providedIn: 'root' })
export class TestDataProfiles {
  private readonly api = inject(ApiTransport);

  async load(id: number, signal: AbortSignal): Promise<TestDataProfile> {
    if (!Number.isSafeInteger(id) || id < 1) throw new Error('A valid test data profile ID is required.');
    const path = profilePath.replace('{testDataId}', String(id)) + '?includeRetired=true';
    const { data } = await this.api.request<TestDataSet>({ path, signal });
    if (data?.id !== id || !Array.isArray(data.values) || !data.values.every(isEntry)) {
      throw new Error('The service returned an incomplete test data profile.');
    }
    return { ...data, id, values: data.values };
  }

  async save(href: string, label: string, entries: readonly TestDataEntry[]): Promise<void> {
    if (!href) throw new Error('The service did not offer this action.');
    const definition = this.definition(label, entries);
    await this.api.request<TestDataSet>({
      href, method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(definition),
    });
  }

  private definition(label: string, entries: readonly TestDataEntry[]): TestDataSetDefinition {
    if (!label.trim()) throw new Error('Enter a profile label.');
    const values: TestDataEntry[] = [];
    const keys = new Set<string>();
    for (const entry of entries) {
      const key = entry.key.trim();
      if (!key && !entry.value) continue;
      if (!key) throw new Error('Every value needs a key.');
      if (keys.has(key)) throw new Error(`The key "${key}" is used more than once.`);
      keys.add(key);
      values.push({ key, value: entry.value });
    }
    return { label: label.trim(), values };
  }
}

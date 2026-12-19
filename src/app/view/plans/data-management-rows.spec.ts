import { describe, expect, it } from 'vitest';
import {
  filterCatalogueRows,
  prepareDataManagementRow,
  type RowFilter,
} from './data-management-rows';
import type { CatalogueRow } from '../../services/catalogue-workspace';

describe('data management rows', () => {
  it('displays the deployment version as its label', () => {
    expect(prepareDataManagementRow({ id: 1, version: '2.0' }, 'deployments').gridLabel).toBe(
      '2.0',
    );
  });

  it('displays the deployment time as its context', () => {
    expect(
      prepareDataManagementRow({ id: 1, deployedAt: '2026-01-01' }, 'deployments').gridContext,
    ).toBe('2026-01-01');
  });

  it('excludes retired plans from the active filter', () => {
    const rows: CatalogueRow[] = [
      { id: 1, retired: true },
      { id: 2, retired: false },
    ];
    const filter: RowFilter = {
      query: '',
      status: 'active',
      section: 'plans',
      results: false,
      selectedTagIds: [],
      tagMatch: 'ANY',
    };
    expect(filterCatalogueRows(rows, filter)).toEqual([rows[1]]);
  });

  it('matches any selected tag by default', () => {
    const rows: CatalogueRow[] = [{ id: 1, tags: [{ id: 7, label: 'smoke' }] }, { id: 2 }];
    const filter: RowFilter = {
      query: '',
      status: 'all',
      section: 'plans',
      results: false,
      selectedTagIds: [7, 8],
      tagMatch: 'ANY',
    };
    expect(filterCatalogueRows(rows, filter)).toEqual([rows[0]]);
  });

  it('requires all selected tags in ALL mode', () => {
    const rows: CatalogueRow[] = [{ id: 1, tags: [{ id: 7, label: 'smoke' }] }];
    const filter: RowFilter = {
      query: '',
      status: 'all',
      section: 'plans',
      results: false,
      selectedTagIds: [7, 8],
      tagMatch: 'ALL',
    };
    expect(filterCatalogueRows(rows, filter)).toEqual([]);
  });
});

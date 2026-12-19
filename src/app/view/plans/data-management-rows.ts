import type { CatalogueRow } from '../../services/catalogue-workspace';

export type TagMatch = 'ANY' | 'ALL';

export interface RowFilter {
  query: string;
  status: string;
  section: string;
  results: boolean;
  selectedTagIds: number[];
  tagMatch: TagMatch;
}

export type DataManagementRow = CatalogueRow & {
  gridLabel: string;
  gridContext: string;
};

export function prepareDataManagementRow(row: CatalogueRow, section: string): DataManagementRow {
  if (section === 'deployments') {
    return { ...row, gridLabel: row.version ?? '—', gridContext: row.deployedAt ?? '—' };
  }
  let status = '—';
  if (row.retired === true) status = 'Retired';
  if (row.retired === false) status = 'Active';
  return { ...row, gridLabel: row.label ?? row.name ?? '—', gridContext: status };
}

export function filterCatalogueRows(rows: CatalogueRow[], filter: RowFilter): CatalogueRow[] {
  const query = filter.query.trim().toLocaleLowerCase();
  const matching = rows.filter(
    (row) =>
      matchesSearch(row, query, filter.results) &&
      matchesStatus(row, filter) &&
      matchesTags(row, filter),
  );
  if (filter.results) {
    return matching.sort((left, right) =>
      String(right.timestamp ?? '').localeCompare(String(left.timestamp ?? '')),
    );
  }
  return matching;
}

function matchesSearch(row: CatalogueRow, query: string, results: boolean): boolean {
  const tags = (row.tags ?? []).map((tag) => tag.label);
  const values = results
    ? [row.id, ...tags]
    : [
        row.id,
        row.label,
        row.name,
        row.type,
        row.locatorString,
        row.version,
        row.deployedAt,
        ...tags,
      ];
  return values.some((value) => value != null && String(value).toLocaleLowerCase().includes(query));
}

function matchesStatus(row: CatalogueRow, filter: RowFilter): boolean {
  if (filter.results || filter.section === 'deployments' || filter.status === 'all') return true;
  return filter.status === 'retired' ? row.retired === true : row.retired !== true;
}

function matchesTags(row: CatalogueRow, filter: RowFilter): boolean {
  if ((!filter.results && filter.section !== 'plans') || filter.selectedTagIds.length === 0)
    return true;
  const rowTagIds = new Set((row.tags ?? []).map((tag) => tag.id));
  return filter.tagMatch === 'ALL'
    ? filter.selectedTagIds.every((id) => rowTagIds.has(id))
    : filter.selectedTagIds.some((id) => rowTagIds.has(id));
}

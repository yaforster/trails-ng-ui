import { ResultIndicator, type Deployment, type PagedTestRunHistory, type TestPlan, type TestRunHistoryPoint } from '../../generated/hateoas';
import type { MetricsDashboardData, MetricsOutcome, MetricsSelection, MetricsRun, MetricsTimelineItem } from './metrics.models';

const indicators: readonly MetricsOutcome[] = [...Object.values(ResultIndicator), 'UNKNOWN'];
const labels: Record<MetricsOutcome, string> = { SUCCESS: 'Successful', PARTIAL_SUCCESS: 'Partial', FAILURE: 'Failed', UNKNOWN: 'Unknown' };

export function assembleMetrics(selection: MetricsSelection, plan: TestPlan | null,
  historyPages: PagedTestRunHistory[], deployments: Deployment[], deploymentWarning: boolean): MetricsDashboardData {
  const runs = unique(historyPages.flatMap(page => page.items ?? []), runKey)
    .map(validateRun)
    .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp) || (a.id ?? 0) - (b.id ?? 0));
  const cleanDeployments = unique(deployments, deploymentKey)
    .filter(item => !!item.deployedAt && validDate(item.deployedAt))
    .sort((a, b) => Date.parse(a.deployedAt!) - Date.parse(b.deployedAt!));
  const totalRuns = runs.length;
  const resultCounts = indicators.map(indicator => {
    const count = runs.filter(run => outcome(run.indicator) === indicator).length;
    return { indicator, label: labels[indicator], count, percentage: totalRuns ? count / totalRuns * 100 : 0 };
  });
  return {
    selection, planLabel: plan?.label?.trim() || `Test plan ${selection.testPlanId}`,
    runs, deployments: cleanDeployments, recentRuns: [...runs].reverse().slice(0, 10),
    activity: activityDays(runs), timeline: timelineItems(runs, cleanDeployments), resultCounts,
    deploymentWarning, totalRuns,
  };
}

function activityDays(runs: MetricsRun[]) {
  const counts = new Map<string, Record<MetricsOutcome, number>>();
  for (const run of runs) {
    const date = new Date(run.timestamp).toISOString().slice(0, 10);
    const daily = counts.get(date) ?? {SUCCESS: 0, PARTIAL_SUCCESS: 0, FAILURE: 0, UNKNOWN: 0};
    daily[outcome(run.indicator)]++;
    counts.set(date, daily);
  }
  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  const days = Array.from({ length: 364 }, (_, index) => {
    const date = new Date(today); date.setUTCDate(today.getUTCDate() - (363 - index));
    const key = date.toISOString().slice(0, 10);
    const daily = counts.get(key) ?? {SUCCESS: 0, PARTIAL_SUCCESS: 0, FAILURE: 0, UNKNOWN: 0};
    const count = daily.SUCCESS + daily.PARTIAL_SUCCESS + daily.FAILURE + daily.UNKNOWN;
    const indicator: MetricsOutcome = daily.FAILURE >= daily.PARTIAL_SUCCESS && daily.FAILURE >= daily.SUCCESS && daily.FAILURE > 0
      ? 'FAILURE' : daily.PARTIAL_SUCCESS >= daily.SUCCESS && daily.PARTIAL_SUCCESS > 0
        ? 'PARTIAL_SUCCESS' : daily.SUCCESS > 0 ? 'SUCCESS' : 'UNKNOWN';
    return { date: key, count, indicator, label: `${key}: ${count} runs, ${daily.SUCCESS} successful, ${daily.PARTIAL_SUCCESS} partial, ${daily.FAILURE} failed${daily.UNKNOWN ? `, ${daily.UNKNOWN} unknown` : ''}` };
  });
  return days;
}

function timelineItems(runs: MetricsRun[], deployments: Deployment[]): MetricsTimelineItem[] {
  const items: MetricsTimelineItem[] = [
    ...runs.map(run => ({ kind: 'run' as const, timestamp: run.timestamp,
      title: run.label || `Run ${run.id ?? ''}`.trim(), detail: labels[outcome(run.indicator)],
      indicator: outcome(run.indicator), runId: run.id })),
    ...deployments.map(deployment => ({ kind: 'deployment' as const, timestamp: deployment.deployedAt!,
      title: `Deployment ${deployment.version || ''}`.trim(), detail: 'Deployment' })),
  ];
  return items.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
}

function unique<T>(items: T[], key: (item: T) => string): T[] {
  const byKey = new Map<string, T>();
  for (const item of items) byKey.set(key(item), item);
  return [...byKey.values()];
}
function runKey(item: TestRunHistoryPoint): string {
  return item.id === undefined ? `${item.timestamp ?? ''}|${item.indicator ?? ''}|${item.label ?? ''}` : `id:${item.id}`;
}
function deploymentKey(item: Deployment): string {
  return item.id === undefined ? `${item.deployedAt ?? ''}|${item.version ?? ''}` : `id:${item.id}`;
}
function validDate(value: string): boolean { return Number.isFinite(Date.parse(value)); }
function outcome(indicator: string | undefined): MetricsOutcome {
  return indicator && Object.values(ResultIndicator).includes(indicator as ResultIndicator)
    ? indicator as ResultIndicator : 'UNKNOWN';
}
function validateRun(run: TestRunHistoryPoint): MetricsRun {
  if (!run.timestamp || !validDate(run.timestamp) ||
      run.id !== undefined && (!Number.isSafeInteger(run.id) || run.id <= 0)) {
    throw new Error('The metrics endpoint returned an invalid test run.');
  }
  return run as MetricsRun;
}

import type { Deployment, ResultIndicator, TestRunHistoryPoint } from '../../generated/hateoas';

export interface MetricsSelection { applicationId: number; stageId: number; testPlanId: number }
export interface MetricsRun extends TestRunHistoryPoint { timestamp: string }
export interface MetricsActivityDay { date: string; count: number; label: string; indicator: MetricsOutcome }
export type MetricsOutcome = ResultIndicator | 'UNKNOWN';
export interface MetricsResultCount { indicator: MetricsOutcome; label: string; count: number; percentage: number }
export interface MetricsTimelineItem {
  kind: 'run' | 'deployment'; timestamp: string; title: string; detail: string;
  indicator?: MetricsOutcome; runId?: number;
}
export interface MetricsDashboardData {
  selection: MetricsSelection;
  planLabel: string;
  runs: MetricsRun[];
  deployments: Deployment[];
  recentRuns: MetricsRun[];
  activity: MetricsActivityDay[];
  timeline: MetricsTimelineItem[];
  resultCounts: MetricsResultCount[];
  deploymentWarning: boolean;
  totalRuns: number;
}
export interface MetricsDashboardState {
  loading: boolean; data: MetricsDashboardData | null; error: string | null;
}

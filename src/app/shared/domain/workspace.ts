export type Access = 'protected' | 'unrestricted' | 'blocked';
export interface Plan { id: number; name: string; retired: boolean }
export interface Result { id: number; plan: string; passed: boolean; timestamp: string }
export interface GraphNode { id: number; name: string; kind: string; target: string }
export interface PlanGraph { plan: Plan; nodes: readonly GraphNode[]; palette: readonly string[] }
export interface ActionEvidence {
  id: number; name: string; passed: boolean; message: string;
  screenshot?: { src: string; description: string };
}
export interface ResultDetailData {
  run: Result; browser: string; setId: number;
  path: { id: number; artifacts: number; actions: readonly ActionEvidence[] };
}

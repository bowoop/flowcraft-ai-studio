import type { Node, Edge } from '@xyflow/react';

export type NodeShape =
  | 'start'
  | 'end'
  | 'process'
  | 'decision'
  | 'io'
  | 'database'
  | 'subroutine';

export type NodeAccent =
  | 'default'
  | 'indigo'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'sky'
  | 'violet';

export type LayoutDirection = 'DOWN' | 'RIGHT';

export type DiagramMode = 'iso' | 'ipo';

export interface IpoRow {
  id: string;
  input: string;
  processTitle: string;
  processBody: string;
  output: string;
  outputBadge?: string;
  connectFrom?: string[];
}

export interface IpoPayload {
  mode: 'ipo';
  title: string;
  headers: [string, string, string];
  rows: IpoRow[];
}

export type ThemeId =
  | 'canva-clean'
  | 'corporate-slate'
  | 'academic-mono'
  | 'warm-notion'
  | 'midnight-pro';

export interface ElkPoint {
  x: number;
  y: number;
}

export interface ElkSection {
  id?: string;
  startPoint: ElkPoint;
  endPoint: ElkPoint;
  bendPoints?: ElkPoint[];
}

export interface FlowNodeData extends Record<string, unknown> {
  label: string;
  shape: NodeShape;
  accent?: NodeAccent;
  lineNumber?: number;
  hasWarning?: boolean;
  warningMessages?: string[];
}

export interface FlowEdgeData extends Record<string, unknown> {
  label?: string;
  isLoop?: boolean;
  isSkip?: boolean;
  elkSections?: ElkSection[];
  elkLabelPos?: ElkPoint;
}

export type FlowNode = Node<FlowNodeData>;
export type FlowEdge = Edge<FlowEdgeData>;

export interface ParseError {
  line: number;
  message: string;
  severity: 'error' | 'warning';
}

export interface ParsedGraph {
  nodes: FlowNode[];
  edges: FlowEdge[];
  parseErrors: ParseError[];
}

export interface AuditWarning {
  id: string;
  nodeId?: string;
  type: 'incomplete-decision' | 'orphan-node' | 'dead-end' | 'missing-start' | 'missing-end';
  message: string;
}

export interface SavedDiagram {
  id: string;
  title: string;
  dslText: string;
  theme: ThemeId;
  direction: LayoutDirection;
  mode?: DiagramMode;
  updatedAt: number;
}

export interface SimpleNode {
  id: string;
  shape: NodeShape;
  label: string;
  accent?: NodeAccent;
}

export interface SimpleEdge {
  source: string;
  target: string;
  label?: string;
  isLoop?: boolean;
  isSkip?: boolean;
}

export interface AIFlowchartPayload {
  title: string;
  direction: LayoutDirection;
  nodes: Array<{
    id: string;
    shape: NodeShape;
    label: string;
  }>;
  edges: Array<{
    source: string;
    target: string;
    label?: string;
    isLoop?: boolean;
    isSkip?: boolean;
  }>;
}

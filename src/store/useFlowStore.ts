import { create } from 'zustand';
import {
  DEFAULT_DSL,
  parseDsl,
  serializeToDsl,
  updateNodeInDsl,
} from '@/engine/parser';
import { auditFlowchart } from '@/engine/audit';
import { generateId } from '@/lib/utils';
import type {
  AIFlowchartPayload,
  AuditWarning,
  FlowEdge,
  FlowNode,
  LayoutDirection,
  NodeAccent,
  NodeShape,
  ParseError,
  SavedDiagram,
  SimpleEdge,
  SimpleNode,
  ThemeId,
} from '@/types/flow';

const STORAGE_KEY_DIAGRAMS = 'flowcraft_diagrams_v1';
const STORAGE_KEY_ACTIVE = 'flowcraft_active_diagram_v1';
const MAX_HISTORY = 60;

interface HistorySnapshot {
  dslText: string;
  direction: LayoutDirection;
  theme: ThemeId;
}

interface FlowStoreState {
  diagrams: SavedDiagram[];
  activeDiagramId: string;
  title: string;
  dslText: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
  parseErrors: ParseError[];
  auditWarnings: AuditWarning[];
  direction: LayoutDirection;
  theme: ThemeId;
  selectedNodeId: string | null;
  layoutVersion: number;
  isHydrated: boolean;

  // Undo / Redo
  past: HistorySnapshot[];
  future: HistorySnapshot[];

  // Actions
  hydrateFromStorage: () => void;
  setDslText: (text: string, recordHistory?: boolean) => void;
  setTitle: (title: string) => void;
  setDirection: (direction: LayoutDirection) => void;
  setTheme: (theme: ThemeId) => void;
  setSelectedNodeId: (id: string | null) => void;
  setLaidOutGraph: (nodes: FlowNode[], edges: FlowEdge[]) => void;

  // Canvas Two-Way Sync Actions
  updateNodeLabel: (nodeId: string, label: string) => void;
  updateNodeShape: (nodeId: string, shape: NodeShape) => void;
  updateNodeAccent: (nodeId: string, accent: NodeAccent) => void;
  addChildNode: (parentId: string, shape?: NodeShape) => void;
  deleteNode: (nodeId: string) => void;

  // AI & Import Actions
  applyAiPayload: (payload: AIFlowchartPayload) => void;
  importState: (data: {
    title?: string;
    dslText: string;
    theme?: ThemeId;
    direction?: LayoutDirection;
  }) => void;

  // Multi-diagram LocalStorage Manager
  createNewDiagram: (title?: string, dslText?: string) => void;
  selectDiagram: (id: string) => void;
  duplicateDiagram: (id: string) => void;
  deleteDiagram: (id: string) => void;
  renameDiagram: (id: string, title: string) => void;

  // History
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;

  // Graph export helper for AI Revise
  getSimpleGraph: () => AIFlowchartPayload;
}

function buildGraphFromDsl(dslText: string) {
  const { nodes, edges, parseErrors } = parseDsl(dslText);
  const auditWarnings = auditFlowchart(nodes, edges);

  const warningsByNode = new Map<string, string[]>();
  for (const w of auditWarnings) {
    if (w.nodeId) {
      const list = warningsByNode.get(w.nodeId) ?? [];
      list.push(w.message);
      warningsByNode.set(w.nodeId, list);
    }
  }

  const annotatedNodes: FlowNode[] = nodes.map((n) => {
    const msgs = warningsByNode.get(n.id);
    return {
      ...n,
      data: {
        ...n.data,
        hasWarning: Boolean(msgs && msgs.length > 0),
        warningMessages: msgs ?? [],
      },
    };
  });

  return { nodes: annotatedNodes, edges, parseErrors, auditWarnings };
}

function persistDiagrams(diagrams: SavedDiagram[], activeId: string) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY_DIAGRAMS, JSON.stringify(diagrams));
    window.localStorage.setItem(STORAGE_KEY_ACTIVE, activeId);
  } catch {
    // Ignore storage quota errors
  }
}

const initialId = 'default_ecommerce_flow';
const initialTitle = 'E-Commerce Order & Payment Flow';
const initialGraph = buildGraphFromDsl(DEFAULT_DSL);

const defaultDiagram: SavedDiagram = {
  id: initialId,
  title: initialTitle,
  dslText: DEFAULT_DSL,
  theme: 'canva-clean',
  direction: 'DOWN',
  updatedAt: Date.now(),
};

export const useFlowStore = create<FlowStoreState>((set, get) => ({
  diagrams: [defaultDiagram],
  activeDiagramId: initialId,
  title: initialTitle,
  dslText: DEFAULT_DSL,
  nodes: initialGraph.nodes,
  edges: initialGraph.edges,
  parseErrors: initialGraph.parseErrors,
  auditWarnings: initialGraph.auditWarnings,
  direction: 'DOWN',
  theme: 'canva-clean',
  selectedNodeId: null,
  layoutVersion: 1,
  isHydrated: false,
  past: [],
  future: [],

  hydrateFromStorage: () => {
    if (typeof window === 'undefined' || get().isHydrated) return;

    try {
      const raw = window.localStorage.getItem(STORAGE_KEY_DIAGRAMS);
      const savedActive = window.localStorage.getItem(STORAGE_KEY_ACTIVE);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedDiagram[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          const active =
            parsed.find((d) => d.id === savedActive) ?? parsed[0];
          const graph = buildGraphFromDsl(active.dslText);
          set({
            diagrams: parsed,
            activeDiagramId: active.id,
            title: active.title,
            dslText: active.dslText,
            theme: active.theme,
            direction: active.direction,
            nodes: graph.nodes,
            edges: graph.edges,
            parseErrors: graph.parseErrors,
            auditWarnings: graph.auditWarnings,
            layoutVersion: get().layoutVersion + 1,
            isHydrated: true,
          });
          return;
        }
      }
    } catch {
      // Fall back to default diagram
    }

    persistDiagrams(get().diagrams, get().activeDiagramId);
    set({ isHydrated: true });
  },

  setDslText: (text, recordHistory = true) => {
    const state = get();
    if (text === state.dslText) return;

    const past = recordHistory
      ? [
          ...state.past.slice(-(MAX_HISTORY - 1)),
          {
            dslText: state.dslText,
            direction: state.direction,
            theme: state.theme,
          },
        ]
      : state.past;

    const graph = buildGraphFromDsl(text);
    const updatedDiagrams = state.diagrams.map((d) =>
      d.id === state.activeDiagramId
        ? { ...d, dslText: text, updatedAt: Date.now() }
        : d
    );
    persistDiagrams(updatedDiagrams, state.activeDiagramId);

    set({
      dslText: text,
      nodes: graph.nodes,
      edges: graph.edges,
      parseErrors: graph.parseErrors,
      auditWarnings: graph.auditWarnings,
      diagrams: updatedDiagrams,
      layoutVersion: state.layoutVersion + 1,
      past,
      future: recordHistory ? [] : state.future,
    });
  },

  setTitle: (title) => {
    const state = get();
    const updatedDiagrams = state.diagrams.map((d) =>
      d.id === state.activeDiagramId
        ? { ...d, title, updatedAt: Date.now() }
        : d
    );
    persistDiagrams(updatedDiagrams, state.activeDiagramId);
    set({ title, diagrams: updatedDiagrams });
  },

  setDirection: (direction) => {
    const state = get();
    if (direction === state.direction) return;
    const past = [
      ...state.past.slice(-(MAX_HISTORY - 1)),
      { dslText: state.dslText, direction: state.direction, theme: state.theme },
    ];
    const updatedDiagrams = state.diagrams.map((d) =>
      d.id === state.activeDiagramId
        ? { ...d, direction, updatedAt: Date.now() }
        : d
    );
    persistDiagrams(updatedDiagrams, state.activeDiagramId);
    set({
      direction,
      diagrams: updatedDiagrams,
      layoutVersion: state.layoutVersion + 1,
      past,
      future: [],
    });
  },

  setTheme: (theme) => {
    const state = get();
    if (theme === state.theme) return;
    const past = [
      ...state.past.slice(-(MAX_HISTORY - 1)),
      { dslText: state.dslText, direction: state.direction, theme: state.theme },
    ];
    const updatedDiagrams = state.diagrams.map((d) =>
      d.id === state.activeDiagramId
        ? { ...d, theme, updatedAt: Date.now() }
        : d
    );
    persistDiagrams(updatedDiagrams, state.activeDiagramId);
    set({
      theme,
      diagrams: updatedDiagrams,
      past,
      future: [],
    });
  },

  setSelectedNodeId: (selectedNodeId) => set({ selectedNodeId }),

  setLaidOutGraph: (nodes, edges) => set({ nodes, edges }),

  updateNodeLabel: (nodeId, label) => {
    const state = get();
    const target = state.nodes.find((n) => n.id === nodeId);
    if (!target) return;
    const trimmed = label.trim();
    if (!trimmed || trimmed === target.data.label) return;

    if (target.data.lineNumber) {
      const nextDsl = updateNodeInDsl(state.dslText, target.data.lineNumber, {
        label: trimmed,
      });
      state.setDslText(nextDsl, true);
      return;
    }

    const simpleNodes: SimpleNode[] = state.nodes.map((n) => ({
      id: n.id,
      shape: n.data.shape,
      label: n.id === nodeId ? trimmed : n.data.label,
      accent: n.data.accent,
    }));
    const simpleEdges: SimpleEdge[] = state.edges.map((e) => ({
      source: e.source,
      target: e.target,
      label: e.data?.label,
      isLoop: e.data?.isLoop,
      isSkip: e.data?.isSkip,
    }));
    state.setDslText(serializeToDsl(simpleNodes, simpleEdges), true);
  },

  updateNodeShape: (nodeId, shape) => {
    const state = get();
    const target = state.nodes.find((n) => n.id === nodeId);
    if (!target || target.data.shape === shape) return;

    if (target.data.lineNumber) {
      const nextDsl = updateNodeInDsl(state.dslText, target.data.lineNumber, {
        shape,
      });
      state.setDslText(nextDsl, true);
      return;
    }

    const simpleNodes: SimpleNode[] = state.nodes.map((n) => ({
      id: n.id,
      shape: n.id === nodeId ? shape : n.data.shape,
      label: n.data.label,
      accent: n.data.accent,
    }));
    const simpleEdges: SimpleEdge[] = state.edges.map((e) => ({
      source: e.source,
      target: e.target,
      label: e.data?.label,
      isLoop: e.data?.isLoop,
      isSkip: e.data?.isSkip,
    }));
    state.setDslText(serializeToDsl(simpleNodes, simpleEdges), true);
  },

  updateNodeAccent: (nodeId, accent) => {
    const state = get();
    const target = state.nodes.find((n) => n.id === nodeId);
    if (!target || (target.data.accent ?? 'default') === accent) return;

    if (target.data.lineNumber) {
      const nextDsl = updateNodeInDsl(state.dslText, target.data.lineNumber, {
        accent,
      });
      state.setDslText(nextDsl, true);
      return;
    }

    const simpleNodes: SimpleNode[] = state.nodes.map((n) => ({
      id: n.id,
      shape: n.data.shape,
      label: n.data.label,
      accent: n.id === nodeId ? accent : n.data.accent,
    }));
    const simpleEdges: SimpleEdge[] = state.edges.map((e) => ({
      source: e.source,
      target: e.target,
      label: e.data?.label,
      isLoop: e.data?.isLoop,
      isSkip: e.data?.isSkip,
    }));
    state.setDslText(serializeToDsl(simpleNodes, simpleEdges), true);
  },

  addChildNode: (parentId, shape = 'process') => {
    const state = get();
    const parent = state.nodes.find((n) => n.id === parentId);
    if (!parent) return;

    const newId = `step_${state.nodes.length + 1}`;
    const simpleNodes: SimpleNode[] = [
      ...state.nodes.map((n) => ({
        id: n.id,
        shape: n.data.shape,
        label: n.data.label,
        accent: n.data.accent,
      })),
      {
        id: newId,
        shape,
        label:
          shape === 'decision'
            ? 'Kondisi Baru?'
            : shape === 'io'
            ? 'Input / Output Baru'
            : shape === 'database'
            ? 'Simpan Data'
            : shape === 'end'
            ? 'Selesai'
            : 'Langkah Baru',
        accent: 'default',
      },
    ];

    const outgoingFromParent = state.edges.filter((e) => e.source === parentId);
    const edgeLabel =
      parent.data.shape === 'decision'
        ? `Cabang ${outgoingFromParent.length + 1}`
        : undefined;

    const simpleEdges: SimpleEdge[] = [
      ...state.edges.map((e) => ({
        source: e.source,
        target: e.target,
        label: e.data?.label,
        isLoop: e.data?.isLoop,
        isSkip: e.data?.isSkip,
      })),
      {
        source: parentId,
        target: newId,
        label: edgeLabel,
      },
    ];

    const nextDsl = serializeToDsl(simpleNodes, simpleEdges);
    state.setDslText(nextDsl, true);
  },

  deleteNode: (nodeId) => {
    const state = get();
    const remainingNodes = state.nodes.filter((n) => n.id !== nodeId);
    if (remainingNodes.length === state.nodes.length) return;

    const incoming = state.edges.filter((e) => e.target === nodeId);
    const outgoing = state.edges.filter((e) => e.source === nodeId);

    // Reconnect bridge edges if a middle linear node was deleted
    const bridgedEdges: SimpleEdge[] = [];
    if (incoming.length === 1 && outgoing.length === 1) {
      if (incoming[0].source !== outgoing[0].target) {
        bridgedEdges.push({
          source: incoming[0].source,
          target: outgoing[0].target,
          label: incoming[0].data?.label || outgoing[0].data?.label,
        });
      }
    }

    const remainingEdges: SimpleEdge[] = [
      ...state.edges
        .filter((e) => e.source !== nodeId && e.target !== nodeId)
        .map((e) => ({
          source: e.source,
          target: e.target,
          label: e.data?.label,
          isLoop: e.data?.isLoop,
          isSkip: e.data?.isSkip,
        })),
      ...bridgedEdges,
    ];

    const simpleNodes: SimpleNode[] = remainingNodes.map((n) => ({
      id: n.id,
      shape: n.data.shape,
      label: n.data.label,
      accent: n.data.accent,
    }));

    const nextDsl = serializeToDsl(simpleNodes, remainingEdges);
    set({ selectedNodeId: null });
    state.setDslText(nextDsl, true);
  },

  applyAiPayload: (payload) => {
    const state = get();
    const dslText = serializeToDsl(payload.nodes, payload.edges);
    const past = [
      ...state.past.slice(-(MAX_HISTORY - 1)),
      { dslText: state.dslText, direction: state.direction, theme: state.theme },
    ];
    const nextDirection = payload.direction ?? state.direction;
    const nextTitle = payload.title?.trim() || state.title;
    const graph = buildGraphFromDsl(dslText);

    const updatedDiagrams = state.diagrams.map((d) =>
      d.id === state.activeDiagramId
        ? {
            ...d,
            title: nextTitle,
            dslText,
            direction: nextDirection,
            updatedAt: Date.now(),
          }
        : d
    );
    persistDiagrams(updatedDiagrams, state.activeDiagramId);

    set({
      title: nextTitle,
      dslText,
      direction: nextDirection,
      nodes: graph.nodes,
      edges: graph.edges,
      parseErrors: graph.parseErrors,
      auditWarnings: graph.auditWarnings,
      diagrams: updatedDiagrams,
      selectedNodeId: null,
      layoutVersion: state.layoutVersion + 1,
      past,
      future: [],
    });
  },

  importState: ({ title, dslText, theme, direction }) => {
    const state = get();
    const past = [
      ...state.past.slice(-(MAX_HISTORY - 1)),
      { dslText: state.dslText, direction: state.direction, theme: state.theme },
    ];
    const nextTheme = theme ?? state.theme;
    const nextDirection = direction ?? state.direction;
    const nextTitle = title ?? state.title;
    const graph = buildGraphFromDsl(dslText);

    const updatedDiagrams = state.diagrams.map((d) =>
      d.id === state.activeDiagramId
        ? {
            ...d,
            title: nextTitle,
            dslText,
            theme: nextTheme,
            direction: nextDirection,
            updatedAt: Date.now(),
          }
        : d
    );
    persistDiagrams(updatedDiagrams, state.activeDiagramId);

    set({
      title: nextTitle,
      dslText,
      theme: nextTheme,
      direction: nextDirection,
      nodes: graph.nodes,
      edges: graph.edges,
      parseErrors: graph.parseErrors,
      auditWarnings: graph.auditWarnings,
      diagrams: updatedDiagrams,
      selectedNodeId: null,
      layoutVersion: state.layoutVersion + 1,
      past,
      future: [],
    });
  },

  createNewDiagram: (title = 'Untitled Flowchart', dslText) => {
    const state = get();
    const starterDsl =
      dslText ??
      `[start] Mulai #start\n[io] Input Data\nProses Utama\n? Berhasil?\n  - Ya -> Simpan Hasil [db]\n  - Tidak -> Tampilkan Error\n[end] Selesai`;
    const newDiag: SavedDiagram = {
      id: generateId('diag'),
      title,
      dslText: starterDsl,
      theme: state.theme,
      direction: 'DOWN',
      updatedAt: Date.now(),
    };
    const nextDiagrams = [newDiag, ...state.diagrams];
    const graph = buildGraphFromDsl(starterDsl);
    persistDiagrams(nextDiagrams, newDiag.id);

    set({
      diagrams: nextDiagrams,
      activeDiagramId: newDiag.id,
      title: newDiag.title,
      dslText: newDiag.dslText,
      theme: newDiag.theme,
      direction: newDiag.direction,
      nodes: graph.nodes,
      edges: graph.edges,
      parseErrors: graph.parseErrors,
      auditWarnings: graph.auditWarnings,
      selectedNodeId: null,
      layoutVersion: state.layoutVersion + 1,
      past: [],
      future: [],
    });
  },

  selectDiagram: (id) => {
    const state = get();
    const found = state.diagrams.find((d) => d.id === id);
    if (!found || found.id === state.activeDiagramId) return;

    const graph = buildGraphFromDsl(found.dslText);
    persistDiagrams(state.diagrams, found.id);

    set({
      activeDiagramId: found.id,
      title: found.title,
      dslText: found.dslText,
      theme: found.theme,
      direction: found.direction,
      nodes: graph.nodes,
      edges: graph.edges,
      parseErrors: graph.parseErrors,
      auditWarnings: graph.auditWarnings,
      selectedNodeId: null,
      layoutVersion: state.layoutVersion + 1,
      past: [],
      future: [],
    });
  },

  duplicateDiagram: (id) => {
    const state = get();
    const found = state.diagrams.find((d) => d.id === id);
    if (!found) return;

    const copy: SavedDiagram = {
      ...found,
      id: generateId('diag'),
      title: `${found.title} (Copy)`,
      updatedAt: Date.now(),
    };
    const nextDiagrams = [copy, ...state.diagrams];
    const graph = buildGraphFromDsl(copy.dslText);
    persistDiagrams(nextDiagrams, copy.id);

    set({
      diagrams: nextDiagrams,
      activeDiagramId: copy.id,
      title: copy.title,
      dslText: copy.dslText,
      theme: copy.theme,
      direction: copy.direction,
      nodes: graph.nodes,
      edges: graph.edges,
      parseErrors: graph.parseErrors,
      auditWarnings: graph.auditWarnings,
      selectedNodeId: null,
      layoutVersion: state.layoutVersion + 1,
      past: [],
      future: [],
    });
  },

  deleteDiagram: (id) => {
    const state = get();
    if (state.diagrams.length <= 1) return;
    const remaining = state.diagrams.filter((d) => d.id !== id);
    const nextActive =
      id === state.activeDiagramId
        ? remaining[0]
        : remaining.find((d) => d.id === state.activeDiagramId) ?? remaining[0];
    const graph = buildGraphFromDsl(nextActive.dslText);
    persistDiagrams(remaining, nextActive.id);

    set({
      diagrams: remaining,
      activeDiagramId: nextActive.id,
      title: nextActive.title,
      dslText: nextActive.dslText,
      theme: nextActive.theme,
      direction: nextActive.direction,
      nodes: graph.nodes,
      edges: graph.edges,
      parseErrors: graph.parseErrors,
      auditWarnings: graph.auditWarnings,
      selectedNodeId: null,
      layoutVersion: state.layoutVersion + 1,
      past: [],
      future: [],
    });
  },

  renameDiagram: (id, title) => {
    const state = get();
    const clean = title.trim() || 'Untitled Flowchart';
    const nextDiagrams = state.diagrams.map((d) =>
      d.id === id ? { ...d, title: clean, updatedAt: Date.now() } : d
    );
    persistDiagrams(nextDiagrams, state.activeDiagramId);
    set({
      diagrams: nextDiagrams,
      title: id === state.activeDiagramId ? clean : state.title,
    });
  },

  undo: () => {
    const state = get();
    if (state.past.length === 0) return;
    const prev = state.past[state.past.length - 1];
    const nextPast = state.past.slice(0, -1);
    const nextFuture = [
      { dslText: state.dslText, direction: state.direction, theme: state.theme },
      ...state.future.slice(0, MAX_HISTORY - 1),
    ];

    const graph = buildGraphFromDsl(prev.dslText);
    const updatedDiagrams = state.diagrams.map((d) =>
      d.id === state.activeDiagramId
        ? {
            ...d,
            dslText: prev.dslText,
            direction: prev.direction,
            theme: prev.theme,
            updatedAt: Date.now(),
          }
        : d
    );
    persistDiagrams(updatedDiagrams, state.activeDiagramId);

    set({
      dslText: prev.dslText,
      direction: prev.direction,
      theme: prev.theme,
      nodes: graph.nodes,
      edges: graph.edges,
      parseErrors: graph.parseErrors,
      auditWarnings: graph.auditWarnings,
      diagrams: updatedDiagrams,
      layoutVersion: state.layoutVersion + 1,
      past: nextPast,
      future: nextFuture,
    });
  },

  redo: () => {
    const state = get();
    if (state.future.length === 0) return;
    const next = state.future[0];
    const nextFuture = state.future.slice(1);
    const nextPast = [
      ...state.past.slice(-(MAX_HISTORY - 1)),
      { dslText: state.dslText, direction: state.direction, theme: state.theme },
    ];

    const graph = buildGraphFromDsl(next.dslText);
    const updatedDiagrams = state.diagrams.map((d) =>
      d.id === state.activeDiagramId
        ? {
            ...d,
            dslText: next.dslText,
            direction: next.direction,
            theme: next.theme,
            updatedAt: Date.now(),
          }
        : d
    );
    persistDiagrams(updatedDiagrams, state.activeDiagramId);

    set({
      dslText: next.dslText,
      direction: next.direction,
      theme: next.theme,
      nodes: graph.nodes,
      edges: graph.edges,
      parseErrors: graph.parseErrors,
      auditWarnings: graph.auditWarnings,
      diagrams: updatedDiagrams,
      layoutVersion: state.layoutVersion + 1,
      past: nextPast,
      future: nextFuture,
    });
  },

  canUndo: () => get().past.length > 0,
  canRedo: () => get().future.length > 0,

  getSimpleGraph: () => {
    const state = get();
    return {
      title: state.title,
      direction: state.direction,
      nodes: state.nodes.map((n) => ({
        id: n.id,
        shape: n.data.shape,
        label: n.data.label,
      })),
      edges: state.edges.map((e) => ({
        source: e.source,
        target: e.target,
        label: e.data?.label,
        isLoop: e.data?.isLoop,
        isSkip: e.data?.isSkip,
      })),
    };
  },
}));

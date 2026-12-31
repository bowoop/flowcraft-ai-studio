import { create } from 'zustand';
import {
  DEFAULT_DSL,
  parseDsl,
  serializeToDsl,
  updateNodeInDsl,
} from '@/engine/parser';
import {
  DEFAULT_IPO_DSL,
  detectDslMode,
  parseIpoDsl,
  serializeIpoToDsl,
} from '@/engine/ipo-parser';
import { auditFlowchart } from '@/engine/audit';
import { generateId } from '@/lib/utils';
import type {
  AIFlowchartPayload,
  AuditWarning,
  DiagramMode,
  FlowEdge,
  FlowNode,
  IpoPayload,
  IpoRow,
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
  mode: DiagramMode;
  title: string;
  dslText: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
  ipoHeaders: [string, string, string];
  ipoRows: IpoRow[];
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
  setMode: (mode: DiagramMode) => void;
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
  applyIpoPayload: (payload: IpoPayload) => void;
  importState: (data: {
    title?: string;
    dslText: string;
    theme?: ThemeId;
    direction?: LayoutDirection;
    mode?: DiagramMode;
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
  getIpoPayload: () => IpoPayload;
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
  mode: 'iso',
  title: initialTitle,
  dslText: DEFAULT_DSL,
  nodes: initialGraph.nodes,
  edges: initialGraph.edges,
  ipoHeaders: ['INPUT', 'PROSES', 'OUTPUT'],
  ipoRows: [],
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
          const detectedMode: DiagramMode =
            active.mode ?? detectDslMode(active.dslText);

          if (detectedMode === 'ipo') {
            const ipo = parseIpoDsl(active.dslText);
            set({
              diagrams: parsed,
              activeDiagramId: active.id,
              mode: 'ipo',
              title: active.title,
              dslText: active.dslText,
              theme: active.theme,
              direction: active.direction,
              ipoHeaders: ipo.headers,
              ipoRows: ipo.rows,
              parseErrors: ipo.parseErrors,
              auditWarnings: [],
              layoutVersion: get().layoutVersion + 1,
              isHydrated: true,
            });
          } else {
            const graph = buildGraphFromDsl(active.dslText);
            set({
              diagrams: parsed,
              activeDiagramId: active.id,
              mode: 'iso',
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
          }
          return;
        }
      }
    } catch {
      // Fall back to default diagram
    }

    persistDiagrams(get().diagrams, get().activeDiagramId);
    set({ isHydrated: true });
  },

  setMode: (nextMode) => {
    const state = get();
    if (nextMode === state.mode) return;

    if (nextMode === 'ipo') {
      // Switch to an existing saved IPO diagram if current is ISO, or create one from template
      const existingIpo = state.diagrams.find(
        (d) => (d.mode ?? detectDslMode(d.dslText)) === 'ipo'
      );
      if (existingIpo) {
        state.selectDiagram(existingIpo.id);
        return;
      }
      const newDiag: SavedDiagram = {
        id: generateId('ipo'),
        title: 'Skema Metodologi Penelitian (IPO)',
        dslText: DEFAULT_IPO_DSL,
        theme: 'corporate-slate',
        direction: 'DOWN',
        mode: 'ipo',
        updatedAt: Date.now(),
      };
      const ipo = parseIpoDsl(newDiag.dslText);
      const nextDiagrams = [newDiag, ...state.diagrams];
      persistDiagrams(nextDiagrams, newDiag.id);
      set({
        diagrams: nextDiagrams,
        activeDiagramId: newDiag.id,
        mode: 'ipo',
        title: newDiag.title,
        dslText: newDiag.dslText,
        theme: newDiag.theme,
        direction: newDiag.direction,
        ipoHeaders: ipo.headers,
        ipoRows: ipo.rows,
        parseErrors: ipo.parseErrors,
        auditWarnings: [],
        selectedNodeId: null,
        past: [],
        future: [],
      });
    } else {
      const existingIso = state.diagrams.find(
        (d) => (d.mode ?? detectDslMode(d.dslText)) === 'iso'
      );
      if (existingIso) {
        state.selectDiagram(existingIso.id);
        return;
      }
      state.createNewDiagram('Untitled Flowchart', DEFAULT_DSL);
    }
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

    const detectedMode: DiagramMode =
      detectDslMode(text) === 'ipo' ? 'ipo' : state.mode;

    const updatedDiagrams = state.diagrams.map((d) =>
      d.id === state.activeDiagramId
        ? { ...d, dslText: text, mode: detectedMode, updatedAt: Date.now() }
        : d
    );
    persistDiagrams(updatedDiagrams, state.activeDiagramId);

    if (detectedMode === 'ipo') {
      const ipo = parseIpoDsl(text);
      set({
        mode: 'ipo',
        dslText: text,
        ipoHeaders: ipo.headers,
        ipoRows: ipo.rows,
        parseErrors: ipo.parseErrors,
        auditWarnings: [],
        diagrams: updatedDiagrams,
        past,
        future: recordHistory ? [] : state.future,
      });
      return;
    }

    const graph = buildGraphFromDsl(text);
    set({
      mode: 'iso',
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

  applyIpoPayload: (payload) => {
    const state = get();
    const dslText = serializeIpoToDsl(payload);
    const past = [
      ...state.past.slice(-(MAX_HISTORY - 1)),
      { dslText: state.dslText, direction: state.direction, theme: state.theme },
    ];
    const nextTitle = payload.title?.trim() || state.title;
    const ipo = parseIpoDsl(dslText);

    const updatedDiagrams = state.diagrams.map((d) =>
      d.id === state.activeDiagramId
        ? {
            ...d,
            title: nextTitle,
            dslText,
            mode: 'ipo' as DiagramMode,
            updatedAt: Date.now(),
          }
        : d
    );
    persistDiagrams(updatedDiagrams, state.activeDiagramId);

    set({
      mode: 'ipo',
      title: nextTitle,
      dslText,
      ipoHeaders: ipo.headers,
      ipoRows: ipo.rows,
      parseErrors: ipo.parseErrors,
      auditWarnings: [],
      diagrams: updatedDiagrams,
      selectedNodeId: null,
      past,
      future: [],
    });
  },

  importState: ({ title, dslText, theme, direction, mode }) => {
    const state = get();
    const past = [
      ...state.past.slice(-(MAX_HISTORY - 1)),
      { dslText: state.dslText, direction: state.direction, theme: state.theme },
    ];
    const nextTheme = theme ?? state.theme;
    const nextDirection = direction ?? state.direction;
    const nextTitle = title ?? state.title;
    const nextMode: DiagramMode = mode ?? detectDslMode(dslText);

    const updatedDiagrams = state.diagrams.map((d) =>
      d.id === state.activeDiagramId
        ? {
            ...d,
            title: nextTitle,
            dslText,
            theme: nextTheme,
            direction: nextDirection,
            mode: nextMode,
            updatedAt: Date.now(),
          }
        : d
    );
    persistDiagrams(updatedDiagrams, state.activeDiagramId);

    if (nextMode === 'ipo') {
      const ipo = parseIpoDsl(dslText);
      set({
        mode: 'ipo',
        title: nextTitle,
        dslText,
        theme: nextTheme,
        direction: nextDirection,
        ipoHeaders: ipo.headers,
        ipoRows: ipo.rows,
        parseErrors: ipo.parseErrors,
        auditWarnings: [],
        diagrams: updatedDiagrams,
        selectedNodeId: null,
        past,
        future: [],
      });
      return;
    }

    const graph = buildGraphFromDsl(dslText);
    set({
      mode: 'iso',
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
    const isIpo = dslText ? detectDslMode(dslText) === 'ipo' : false;
    const starterDsl =
      dslText ??
      `[start] Mulai #start\n[io] Input Data\nProses Utama\n? Berhasil?\n  - Ya -> Simpan Hasil [db]\n  - Tidak -> Tampilkan Error\n[end] Selesai`;
    const newDiag: SavedDiagram = {
      id: generateId('diag'),
      title,
      dslText: starterDsl,
      theme: state.theme,
      direction: 'DOWN',
      mode: isIpo ? 'ipo' : 'iso',
      updatedAt: Date.now(),
    };
    const nextDiagrams = [newDiag, ...state.diagrams];
    persistDiagrams(nextDiagrams, newDiag.id);

    if (isIpo) {
      const ipo = parseIpoDsl(starterDsl);
      set({
        diagrams: nextDiagrams,
        activeDiagramId: newDiag.id,
        mode: 'ipo',
        title: newDiag.title,
        dslText: newDiag.dslText,
        theme: newDiag.theme,
        direction: newDiag.direction,
        ipoHeaders: ipo.headers,
        ipoRows: ipo.rows,
        parseErrors: ipo.parseErrors,
        auditWarnings: [],
        selectedNodeId: null,
        past: [],
        future: [],
      });
      return;
    }

    const graph = buildGraphFromDsl(starterDsl);
    set({
      diagrams: nextDiagrams,
      activeDiagramId: newDiag.id,
      mode: 'iso',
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

    const nextMode: DiagramMode = found.mode ?? detectDslMode(found.dslText);
    persistDiagrams(state.diagrams, found.id);

    if (nextMode === 'ipo') {
      const ipo = parseIpoDsl(found.dslText);
      const coercedTheme: ThemeId =
        found.theme === 'academic-mono' ? 'academic-mono' : 'corporate-slate';
      set({
        activeDiagramId: found.id,
        mode: 'ipo',
        title: found.title,
        dslText: found.dslText,
        theme: coercedTheme,
        direction: found.direction,
        ipoHeaders: ipo.headers,
        ipoRows: ipo.rows,
        parseErrors: ipo.parseErrors,
        auditWarnings: [],
        selectedNodeId: null,
        past: [],
        future: [],
      });
      return;
    }

    const graph = buildGraphFromDsl(found.dslText);
    set({
      activeDiagramId: found.id,
      mode: 'iso',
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

  getIpoPayload: () => {
    const state = get();
    return {
      mode: 'ipo',
      title: state.title,
      headers: state.ipoHeaders,
      rows: state.ipoRows,
    };
  },
}));

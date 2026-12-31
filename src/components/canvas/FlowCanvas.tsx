'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useNodesInitialized,
  useReactFlow,
  type NodeChange,
  applyNodeChanges,
} from '@xyflow/react';
import {
  ArrowDown,
  ArrowRight,
  Map as MapIcon,
  Maximize2,
  Minus,
  Plus,
} from 'lucide-react';
import { useFlowStore } from '@/store/useFlowStore';
import { runElkLayout } from '@/engine/layout';
import { THEMES } from '@/lib/themes';
import { nodeTypes } from '@/components/canvas/CustomNodes';
import { ElkEdge } from '@/components/canvas/ElkEdge';
import type { FlowNode } from '@/types/flow';
import { cn } from '@/lib/utils';

const edgeTypes = {
  elk: ElkEdge,
};

function FlowCanvasInner() {
  const nodes = useFlowStore((s) => s.nodes);
  const edges = useFlowStore((s) => s.edges);
  const direction = useFlowStore((s) => s.direction);
  const themeId = useFlowStore((s) => s.theme);
  const layoutVersion = useFlowStore((s) => s.layoutVersion);
  const setLaidOutGraph = useFlowStore((s) => s.setLaidOutGraph);
  const setDirection = useFlowStore((s) => s.setDirection);
  const setSelectedNodeId = useFlowStore((s) => s.setSelectedNodeId);

  const theme = THEMES[themeId] ?? THEMES['canva-clean'];
  const { fitView, zoomIn, zoomOut, getNodes } = useReactFlow<FlowNode>();
  const nodesInitialized = useNodesInitialized({ includeHiddenNodes: false });

  const [mounted, setMounted] = useState(false);
  const [showMinimap, setShowMinimap] = useState(true);
  const [isLayouting, setIsLayouting] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const lastPass1KeyRef = useRef<string>('');
  const lastPass2KeyRef = useRef<string>('');
  const layoutJobIdRef = useRef<number>(0);

  // Pass 1: Immediate layout when DSL or direction changes
  useEffect(() => {
    const pass1Key = `${layoutVersion}:${direction}`;
    if (lastPass1KeyRef.current === pass1Key) return;
    lastPass1KeyRef.current = pass1Key;

    const currentNodes = useFlowStore.getState().nodes;
    const currentEdges = useFlowStore.getState().edges;
    if (currentNodes.length === 0) return;

    const jobId = ++layoutJobIdRef.current;
    setIsLayouting(true);

    runElkLayout(currentNodes, currentEdges, direction)
      .then((result) => {
        if (layoutJobIdRef.current !== jobId) return;
        setLaidOutGraph(result.nodes, result.edges);
      })
      .catch((err) => {
        console.error('ELK Pass 1 error:', err);
      })
      .finally(() => {
        if (layoutJobIdRef.current === jobId) {
          setIsLayouting(false);
        }
      });
  }, [layoutVersion, direction, setLaidOutGraph]);

  // Pass 2: True Two-Pass Measure-Then-Layout using actual DOM node.measured dimensions
  useEffect(() => {
    if (!nodesInitialized) return;

    const rfNodes = getNodes();
    if (rfNodes.length === 0) return;

    const measuredMap = new Map<string, { width: number; height: number }>();
    const sigParts: string[] = [];

    for (const n of rfNodes) {
      const w = n.measured?.width;
      const h = n.measured?.height;
      if (w && h && w > 0 && h > 0) {
        const rw = Math.round(w);
        const rh = Math.round(h);
        measuredMap.set(n.id, { width: rw, height: rh });
        sigParts.push(`${n.id}:${rw}x${rh}`);
      }
    }

    if (measuredMap.size === 0) return;

    const pass2Key = `${layoutVersion}:${direction}:${sigParts.join('|')}`;
    if (lastPass2KeyRef.current === pass2Key) return;
    lastPass2KeyRef.current = pass2Key;

    const timer = window.setTimeout(() => {
      const latestNodes = useFlowStore.getState().nodes;
      const latestEdges = useFlowStore.getState().edges;
      if (latestNodes.length === 0) return;

      const jobId = ++layoutJobIdRef.current;
      runElkLayout(latestNodes, latestEdges, direction, measuredMap)
        .then((result) => {
          if (layoutJobIdRef.current !== jobId) return;
          setLaidOutGraph(result.nodes, result.edges);
          requestAnimationFrame(() => {
            fitView({ padding: 0.1, duration: 240, maxZoom: 1.2 });
          });
        })
        .catch((err) => {
          console.error('ELK Pass 2 error:', err);
        })
        .finally(() => {
          if (layoutJobIdRef.current === jobId) {
            setIsLayouting(false);
          }
        });
    }, 45);

    return () => window.clearTimeout(timer);
  }, [nodesInitialized, nodes, layoutVersion, direction, getNodes, setLaidOutGraph, fitView]);

  const onNodesChange = useCallback(
    (changes: NodeChange<FlowNode>[]) => {
      // Allow React Flow internal dimension/selection updates without breaking auto-layout
      const current = useFlowStore.getState().nodes;
      const updated = applyNodeChanges(changes, current);
      useFlowStore.setState({ nodes: updated });
    },
    []
  );

  const proOptions = useMemo(() => ({ hideAttribution: true }), []);

  return (
    <div
      id="flowcraft-canvas-wrapper"
      className="relative w-full h-full overflow-hidden transition-colors duration-200"
      style={{ backgroundColor: theme.canvasBg }}
    >
      {/* Shared SVG Arrowhead Markers for Crisp Orthogonal Edges & Clean Export */}
      <svg className="absolute w-0 h-0 pointer-events-none" aria-hidden="true">
        <defs>
          <marker
            id="flow-arrow-default"
            viewBox="0 0 12 12"
            refX="10"
            refY="6"
            markerWidth="8"
            markerHeight="8"
            orient="auto-start-reverse"
          >
            <path d="M 1 1.5 L 10.5 6 L 1 10.5 z" fill={theme.edgeColor} />
          </marker>
          <marker
            id="flow-arrow-loop"
            viewBox="0 0 12 12"
            refX="10"
            refY="6"
            markerWidth="8"
            markerHeight="8"
            orient="auto-start-reverse"
          >
            <path d="M 1 1.5 L 10.5 6 L 1 10.5 z" fill={theme.loopEdgeColor} />
          </marker>
          <marker
            id="flow-arrow-selected"
            viewBox="0 0 12 12"
            refX="10"
            refY="6"
            markerWidth="8"
            markerHeight="8"
            orient="auto-start-reverse"
          >
            <path d="M 1 1.5 L 10.5 6 L 1 10.5 z" fill={theme.selectionRing} />
          </marker>
        </defs>
      </svg>

      {mounted && (
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodesChange={onNodesChange}
          onNodeClick={(_, node) => setSelectedNodeId(node.id)}
          onPaneClick={() => setSelectedNodeId(null)}
          defaultViewport={{ x: 0, y: 0, zoom: 1 }}
          minZoom={0.15}
          maxZoom={2.5}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable
          proOptions={proOptions}
          className="w-full h-full"
        >
          <Background
            variant={BackgroundVariant.Dots}
            gap={20}
            size={1.25}
            color={theme.dotColor}
          />

          {showMinimap && nodesInitialized && nodes.length > 0 && (
            <MiniMap
              pannable
              zoomable
              position="bottom-right"
              style={{
                backgroundColor: theme.minimapBg,
                border: `1px solid ${theme.isDark ? '#334155' : '#E2E8F0'}`,
                borderRadius: '12px',
              }}
              maskColor={theme.minimapMask}
              nodeColor={theme.minimapNode}
              className="no-export !shadow-md"
            />
          )}
        </ReactFlow>
      )}

      {/* Subtle layout status pill */}
      {isLayouting && (
        <div className="no-export absolute top-3 right-14 z-20 px-2.5 py-1 rounded-full text-[11px] font-medium bg-indigo-600/90 text-white shadow-sm">
          Auto-layouting...
        </div>
      )}

      {/* Floating Bottom-Left Controls */}
      <div
        className={cn(
          'no-export absolute bottom-4 left-4 z-10 flex items-center gap-1 rounded-xl border p-1 shadow-md backdrop-blur-md',
          theme.isDark
            ? 'bg-slate-900/90 border-slate-700 text-slate-200'
            : 'bg-white/90 border-slate-200 text-slate-700'
        )}
      >
        <button
          type="button"
          title="Zoom Out"
          onClick={() => zoomOut({ duration: 180 })}
          className={cn(
            'p-1.5 rounded-lg transition-colors cursor-pointer',
            theme.isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
          )}
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          type="button"
          title="Zoom In"
          onClick={() => zoomIn({ duration: 180 })}
          className={cn(
            'p-1.5 rounded-lg transition-colors cursor-pointer',
            theme.isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
          )}
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          title="Fit View"
          onClick={() => fitView({ padding: 0.16, duration: 240, maxZoom: 1.25 })}
          className={cn(
            'p-1.5 rounded-lg transition-colors cursor-pointer',
            theme.isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
          )}
        >
          <Maximize2 className="w-4 h-4" />
        </button>

        <div
          className={cn(
            'w-px h-4 mx-0.5',
            theme.isDark ? 'bg-slate-700' : 'bg-slate-200'
          )}
        />

        <button
          type="button"
          title={
            direction === 'DOWN'
              ? 'Switch to Horizontal (Left → Right)'
              : 'Switch to Vertical (Top → Bottom)'
          }
          onClick={() => setDirection(direction === 'DOWN' ? 'RIGHT' : 'DOWN')}
          className={cn(
            'flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer',
            theme.isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
          )}
        >
          {direction === 'DOWN' ? (
            <>
              <ArrowDown className="w-3.5 h-3.5 text-indigo-500" />
              <span>Vertical</span>
            </>
          ) : (
            <>
              <ArrowRight className="w-3.5 h-3.5 text-indigo-500" />
              <span>Horizontal</span>
            </>
          )}
        </button>

        <button
          type="button"
          title="Toggle Minimap"
          onClick={() => setShowMinimap((v) => !v)}
          className={cn(
            'p-1.5 rounded-lg transition-colors cursor-pointer',
            showMinimap
              ? 'bg-indigo-600/15 text-indigo-500'
              : theme.isDark
              ? 'hover:bg-slate-800'
              : 'hover:bg-slate-100'
          )}
        >
          <MapIcon className="w-4 h-4" />
        </button>
      </div>

      {/* Subtle hint */}
      <div
        className={cn(
          'no-export hidden md:flex absolute top-3 left-3 z-10 items-center gap-2 rounded-lg px-2.5 py-1 text-[11px] border backdrop-blur-sm select-none',
          theme.isDark
            ? 'bg-slate-900/75 border-slate-800 text-slate-400'
            : 'bg-white/80 border-slate-200/80 text-slate-500'
        )}
      >
        <span>Click node for toolbar</span>
        <span className="opacity-40">•</span>
        <span>Double-click to edit text</span>
      </div>
    </div>
  );
}

export function FlowCanvas() {
  return (
    <ReactFlowProvider>
      <FlowCanvasInner />
    </ReactFlowProvider>
  );
}

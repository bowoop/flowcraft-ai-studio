import type {
  ElkPoint,
  ElkSection,
  FlowEdge,
  FlowNode,
  LayoutDirection,
  NodeShape,
} from '@/types/flow';

interface ElkNodeInput {
  id: string;
  width: number;
  height: number;
}

interface ElkEdgeInput {
  id: string;
  sources: string[];
  targets: string[];
  labels?: Array<{ text: string; width: number; height: number }>;
}

interface ElkLayoutResultEdge {
  id: string;
  sections?: Array<{
    id?: string;
    startPoint: ElkPoint;
    endPoint: ElkPoint;
    bendPoints?: ElkPoint[];
  }>;
  labels?: Array<{
    x?: number;
    y?: number;
    width?: number;
    height?: number;
  }>;
}

interface ElkLayoutResult {
  children?: Array<{
    id: string;
    x?: number;
    y?: number;
    width?: number;
    height?: number;
  }>;
  edges?: ElkLayoutResultEdge[];
}

interface ElkInstance {
  layout: (graph: Record<string, unknown>) => Promise<ElkLayoutResult>;
}

let elkInstancePromise: Promise<ElkInstance> | null = null;

async function getElk(): Promise<ElkInstance> {
  if (!elkInstancePromise) {
    elkInstancePromise = import('elkjs/lib/elk.bundled.js').then((mod) => {
      const ELK = (mod.default ?? mod) as unknown as new () => ElkInstance;
      return new ELK();
    });
  }
  return elkInstancePromise;
}

/**
 * Fallback dimension estimator for Pass 1 (before actual DOM ResizeObserver
 * measurements are available from React Flow). Matches CustomNodes sizing rules.
 */
export function estimateNodeDimensions(
  label: string,
  shape: NodeShape
): { width: number; height: number } {
  const clean = label.trim() || 'Step';
  const charWidth = 7.6;
  const maxTextWidth = shape === 'decision' ? 168 : 190;
  const rawWidth = clean.length * charWidth;
  const lines = Math.max(1, Math.ceil(rawWidth / maxTextWidth));
  const textW = Math.min(maxTextWidth, Math.max(84, rawWidth));
  const textH = lines * 20;

  switch (shape) {
    case 'decision': {
      const outerW = Math.ceil(textW + textH * 0.8 + 44);
      const outerH = Math.ceil(textH + textW * 0.45 + 32);
      return { width: Math.max(150, outerW), height: Math.max(92, outerH) };
    }
    case 'io':
      return {
        width: Math.max(145, Math.ceil(textW + 64)),
        height: Math.max(50, Math.ceil(textH + 26)),
      };
    case 'database':
      return {
        width: Math.max(145, Math.ceil(textW + 48)),
        height: Math.max(66, Math.ceil(textH + 42)),
      };
    case 'subroutine':
      return {
        width: Math.max(150, Math.ceil(textW + 60)),
        height: Math.max(50, Math.ceil(textH + 26)),
      };
    case 'start':
    case 'end':
      return {
        width: Math.max(124, Math.ceil(textW + 52)),
        height: Math.max(46, Math.ceil(textH + 24)),
      };
    case 'process':
    default:
      return {
        width: Math.max(140, Math.ceil(textW + 48)),
        height: Math.max(50, Math.ceil(textH + 26)),
      };
  }
}

export async function runElkLayout(
  nodes: FlowNode[],
  edges: FlowEdge[],
  direction: LayoutDirection,
  measuredSizes?: Map<string, { width: number; height: number }>
): Promise<{ nodes: FlowNode[]; edges: FlowEdge[] }> {
  if (nodes.length === 0) {
    return { nodes, edges };
  }

  const elk = await getElk();

  const elkNodes: ElkNodeInput[] = nodes.map((node) => {
    const measured = measuredSizes?.get(node.id);
    const rfWidth = node.measured?.width;
    const rfHeight = node.measured?.height;
    const est = estimateNodeDimensions(node.data.label, node.data.shape);

    const width = Math.ceil(measured?.width ?? rfWidth ?? est.width);
    const height = Math.ceil(measured?.height ?? rfHeight ?? est.height);

    return {
      id: node.id,
      width: Math.max(80, width),
      height: Math.max(40, height),
    };
  });

  const nodeIds = new Set(nodes.map((n) => n.id));
  const validEdges = edges.filter(
    (e) => nodeIds.has(e.source) && nodeIds.has(e.target)
  );

  const elkEdges: ElkEdgeInput[] = validEdges.map((edge) => {
    const labelText = edge.data?.label?.trim();
    return {
      id: edge.id,
      sources: [edge.source],
      targets: [edge.target],
      ...(labelText
        ? {
            labels: [
              {
                text: labelText,
                width: Math.max(36, Math.ceil(labelText.length * 7.2 + 20)),
                height: 24,
              },
            ],
          }
        : {}),
    };
  });

  const graph = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': direction,
      'elk.edgeRouting': 'ORTHOGONAL',
      'elk.layered.spacing.nodeNodeBetweenLayers': '64',
      'elk.spacing.nodeNode': '48',
      'elk.layered.spacing.edgeNodeBetweenLayers': '32',
      'elk.spacing.edgeEdge': '20',
      'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
      'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
      'elk.edgeLabels.placement': 'CENTER',
      'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
      'elk.padding': '[top=36,left=36,bottom=36,right=36]',
    },
    children: elkNodes,
    edges: elkEdges,
  };

  const layout = await elk.layout(graph);

  const posMap = new Map<string, { x: number; y: number }>();
  for (const child of layout.children ?? []) {
    posMap.set(child.id, {
      x: Math.round(child.x ?? 0),
      y: Math.round(child.y ?? 0),
    });
  }

  const edgeLayoutMap = new Map<
    string,
    { sections?: ElkSection[]; labelPos?: ElkPoint }
  >();
  for (const e of layout.edges ?? []) {
    const firstLabel = e.labels?.[0];
    const labelPos =
      firstLabel && typeof firstLabel.x === 'number' && typeof firstLabel.y === 'number'
        ? {
            x: firstLabel.x + (firstLabel.width ?? 0) / 2,
            y: firstLabel.y + (firstLabel.height ?? 0) / 2,
          }
        : undefined;

    edgeLayoutMap.set(e.id, {
      sections: e.sections,
      labelPos,
    });
  }

  const laidOutNodes: FlowNode[] = nodes.map((node) => {
    const pos = posMap.get(node.id) ?? node.position;
    return {
      ...node,
      position: pos,
    };
  });

  const laidOutEdges: FlowEdge[] = validEdges.map((edge) => {
    const edgeInfo = edgeLayoutMap.get(edge.id);
    return {
      ...edge,
      data: {
        ...edge.data,
        elkSections: edgeInfo?.sections,
        elkLabelPos: edgeInfo?.labelPos,
      },
    };
  });

  return { nodes: laidOutNodes, edges: laidOutEdges };
}

import { z } from 'zod';
import { Type, type Schema } from '@google/genai';
import type { AIFlowchartPayload } from '@/types/flow';

export const NodeShapeSchema = z.enum([
  'start',
  'end',
  'process',
  'decision',
  'io',
  'database',
  'subroutine',
]);

export const LayoutDirectionSchema = z.enum(['DOWN', 'RIGHT']);

export const AIFlowchartNodeSchema = z.object({
  id: z.string().min(1).max(64),
  shape: NodeShapeSchema,
  label: z.string().min(1).max(160),
});

export const AIFlowchartEdgeSchema = z.object({
  source: z.string().min(1),
  target: z.string().min(1),
  label: z.string().max(60).optional(),
  isLoop: z.boolean().optional(),
  isSkip: z.boolean().optional(),
});

export const AIFlowchartPayloadSchema = z.object({
  title: z.string().min(1).max(120),
  direction: LayoutDirectionSchema.default('DOWN'),
  nodes: z.array(AIFlowchartNodeSchema).min(1).max(60),
  edges: z.array(AIFlowchartEdgeSchema).max(120),
});

export const GenerateRequestSchema = z.object({
  mode: z.enum(['text', 'sketch', 'revise']),
  text: z.string().max(20000).optional(),
  imageBase64: z.string().max(5_000_000).optional(),
  mimeType: z.string().max(100).optional(),
  density: z.enum(['concise', 'detailed']).default('detailed'),
  currentGraph: AIFlowchartPayloadSchema.optional(),
});

export const GEMINI_FLOWCHART_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    title: {
      type: Type.STRING,
      description: 'Concise title of the flowchart in the same language as user input.',
    },
    direction: {
      type: Type.STRING,
      enum: ['DOWN', 'RIGHT'],
      description: 'Preferred layout direction. Use DOWN by default unless horizontal fits better.',
    },
    nodes: {
      type: Type.ARRAY,
      description: 'Ordered list of flowchart nodes using standard ISO shapes.',
      items: {
        type: Type.OBJECT,
        properties: {
          id: {
            type: Type.STRING,
            description: 'Unique short alphanumeric/underscore ID (e.g. start, input_data, check_valid).',
          },
          shape: {
            type: Type.STRING,
            enum: ['start', 'end', 'process', 'decision', 'io', 'database', 'subroutine'],
            description: 'ISO flowchart shape type.',
          },
          label: {
            type: Type.STRING,
            description: 'Concise readable label (3-8 words) in the same language as the input.',
          },
        },
        required: ['id', 'shape', 'label'],
      },
    },
    edges: {
      type: Type.ARRAY,
      description: 'Directed connections between nodes. All source and target IDs MUST exist in nodes.',
      items: {
        type: Type.OBJECT,
        properties: {
          source: { type: Type.STRING },
          target: { type: Type.STRING },
          label: {
            type: Type.STRING,
            description: 'Branch or condition label (mandatory for all outgoing edges from decision nodes).',
          },
          isLoop: {
            type: Type.BOOLEAN,
            description: 'True if this edge loops back to an earlier step.',
          },
          isSkip: {
            type: Type.BOOLEAN,
            description: 'True if this edge skips forward over intermediate steps.',
          },
        },
        required: ['source', 'target'],
      },
    },
  },
  required: ['title', 'direction', 'nodes', 'edges'],
};

export function sanitizeAiPayload(raw: AIFlowchartPayload): AIFlowchartPayload {
  const seenIds = new Set<string>();
  const idMap = new Map<string, string>();
  const nodes: AIFlowchartPayload['nodes'] = [];

  for (const n of raw.nodes) {
    let cleanId = n.id.replace(/[^A-Za-z0-9_-]/g, '_').trim() || `node_${nodes.length + 1}`;
    if (seenIds.has(cleanId)) {
      let c = 2;
      while (seenIds.has(`${cleanId}_${c}`)) c++;
      cleanId = `${cleanId}_${c}`;
    }
    seenIds.add(cleanId);
    idMap.set(n.id, cleanId);
    nodes.push({
      id: cleanId,
      shape: n.shape,
      label: n.label.replace(/\s+/g, ' ').trim(),
    });
  }

  const orderMap = new Map<string, number>();
  nodes.forEach((n, idx) => orderMap.set(n.id, idx));

  const edgeDedup = new Set<string>();
  const edges: AIFlowchartPayload['edges'] = [];

  for (const e of raw.edges) {
    const src = idMap.get(e.source) ?? (seenIds.has(e.source) ? e.source : null);
    const tgt = idMap.get(e.target) ?? (seenIds.has(e.target) ? e.target : null);
    if (!src || !tgt) continue;

    const cleanLabel = e.label?.trim() || undefined;
    const key = `${src}->${tgt}::${cleanLabel ?? ''}`;
    if (edgeDedup.has(key)) continue;
    edgeDedup.add(key);

    const srcIdx = orderMap.get(src) ?? 0;
    const tgtIdx = orderMap.get(tgt) ?? 0;

    edges.push({
      source: src,
      target: tgt,
      label: cleanLabel,
      isLoop: e.isLoop ?? tgtIdx <= srcIdx,
      isSkip: e.isSkip ?? tgtIdx > srcIdx + 1,
    });
  }

  return {
    title: raw.title.trim() || 'AI Generated Flowchart',
    direction: raw.direction === 'RIGHT' ? 'RIGHT' : 'DOWN',
    nodes,
    edges,
  };
}

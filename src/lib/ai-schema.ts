import { z } from 'zod';
import { Type, type Schema } from '@google/genai';
import type { AIFlowchartPayload, IpoPayload } from '@/types/flow';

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

export const IpoRowSchema = z.object({
  id: z.string().min(1).max(64),
  input: z.string().min(1).max(800),
  processTitle: z.string().min(1).max(200),
  processBody: z.string().max(1200).default(''),
  output: z.string().min(1).max(400),
  outputBadge: z.string().max(120).optional(),
  connectFrom: z.array(z.string()).optional(),
});

export const IpoPayloadSchema = z.object({
  mode: z.literal('ipo').default('ipo'),
  title: z.string().min(1).max(160),
  headers: z.tuple([z.string(), z.string(), z.string()]).default(['INPUT', 'PROSES', 'OUTPUT']),
  rows: z.array(IpoRowSchema).min(1).max(20),
});

export const GenerateRequestSchema = z.object({
  diagramMode: z.enum(['iso', 'ipo']).default('iso'),
  mode: z.enum(['text', 'sketch', 'revise']),
  text: z.string().max(20000).optional(),
  imageBase64: z.string().max(5_000_000).optional(),
  mimeType: z.string().max(100).optional(),
  density: z.enum(['concise', 'detailed']).default('detailed'),
  currentGraph: AIFlowchartPayloadSchema.optional(),
  currentIpo: IpoPayloadSchema.optional(),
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

export const GEMINI_IPO_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    mode: {
      type: Type.STRING,
      enum: ['ipo'],
    },
    title: {
      type: Type.STRING,
      description: 'Title of the research methodology / IPO diagram in the same language as input.',
    },
    headers: {
      type: Type.ARRAY,
      description: 'Exactly 3 column header labels, e.g. ["INPUT", "PROSES", "OUTPUT"].',
      items: { type: Type.STRING },
    },
    rows: {
      type: Type.ARRAY,
      description: 'Ordered methodology stages from top to bottom. Preserve ALL technical details verbatim without summarizing.',
      items: {
        type: Type.OBJECT,
        properties: {
          id: {
            type: Type.STRING,
            description: 'Unique snake_case row ID (e.g. row_cmc, row_ka, row_hidrogel).',
          },
          input: {
            type: Type.STRING,
            description: 'Full input materials/reagents/samples with line breaks (\\n) where appropriate.',
          },
          processTitle: {
            type: Type.STRING,
            description: 'Bold stage title shown in the process card header bar.',
          },
          processBody: {
            type: Type.STRING,
            description: 'Full detailed steps, conditions, temperatures, RPM, durations, ratios, numbered lists (1. ..., 2. ...). Use **bold** for sub-labels and *italic* for foreign technical terms.',
          },
          output: {
            type: Type.STRING,
            description: 'Primary output label for this row.',
          },
          outputBadge: {
            type: Type.STRING,
            description: 'Optional dark badge below output (e.g. "Memenuhi Tujuan 1 & 2"). Omit if not present.',
          },
          connectFrom: {
            type: Type.ARRAY,
            description: 'IDs of previous rows whose OUTPUT connects via dashed line into this row INPUT. Empty array [] for independent parallel starting rows.',
            items: { type: Type.STRING },
          },
        },
        required: ['id', 'input', 'processTitle', 'processBody', 'output'],
      },
    },
  },
  required: ['mode', 'title', 'headers', 'rows'],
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

export function sanitizeIpoPayload(raw: {
  title: string;
  headers?: string[];
  rows: IpoPayload['rows'];
}): IpoPayload {
  const seenIds = new Set<string>();
  const idMap = new Map<string, string>();
  const rows: IpoPayload['rows'] = [];

  raw.rows.forEach((r, idx) => {
    let cleanId = r.id.replace(/[^A-Za-z0-9_-]/g, '_').trim() || `row_${idx + 1}`;
    if (seenIds.has(cleanId)) {
      let c = 2;
      while (seenIds.has(`${cleanId}_${c}`)) c++;
      cleanId = `${cleanId}_${c}`;
    }
    seenIds.add(cleanId);
    idMap.set(r.id, cleanId);
    rows.push({
      id: cleanId,
      input: r.input.trim(),
      processTitle: r.processTitle.trim(),
      processBody: (r.processBody ?? '').trim(),
      output: r.output.trim(),
      outputBadge: r.outputBadge?.trim() || undefined,
      connectFrom: r.connectFrom,
    });
  });

  const normalizedRows = rows.map((r, idx) => {
    if (!r.connectFrom) {
      return {
        ...r,
        connectFrom: idx > 0 ? [rows[idx - 1].id] : [],
      };
    }
    const valid = r.connectFrom
      .map((cid) => idMap.get(cid) ?? (seenIds.has(cid) ? cid : null))
      .filter((cid): cid is string => Boolean(cid) && cid !== r.id);
    return { ...r, connectFrom: valid };
  });

  const headers: [string, string, string] =
    raw.headers && raw.headers.length === 3
      ? [raw.headers[0], raw.headers[1], raw.headers[2]]
      : ['INPUT', 'PROSES', 'OUTPUT'];

  return {
    mode: 'ipo',
    title: raw.title.trim() || 'Skema Metodologi IPO',
    headers,
    rows: normalizedRows,
  };
}

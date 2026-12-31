import type {
  FlowEdge,
  FlowNode,
  NodeAccent,
  NodeShape,
  ParsedGraph,
  ParseError,
  SimpleEdge,
  SimpleNode,
} from '@/types/flow';

export const DEFAULT_DSL = `[start] Mulai Checkout #start
[io] Input Alamat & Metode Bayar #input_bayar
[sub] Validasi Keranjang & Stok
? Stok & Pembayaran Valid? #cek_valid
  - Ya -> Proses Pembayaran Gateway
    || [db] Simpan Order ke Database
    || Kirim Invoice & Notifikasi Email
    || Kurangi Stok Gudang
    [io] Tampilkan Bukti Transaksi
  - Tidak -> [io] Tampilkan Pesan Gagal
    ? Coba Bayar Ulang? #cek_ulang
      - Ya -> #input_bayar (Perbaiki Data)
      - Tidak -> Batalkan Pesanan
[end] Selesai`;

const VALID_ACCENTS = new Set<NodeAccent>([
  'indigo',
  'emerald',
  'amber',
  'rose',
  'sky',
  'violet',
]);

interface DslLineNode {
  indent: number;
  lineNumber: number;
  raw: string;
  trimmed: string;
  children: DslLineNode[];
}

interface TailRef {
  nodeId: string;
  edgeLabel?: string;
}

interface PendingJump {
  sourceId: string;
  targetId: string;
  label?: string;
  lineNumber: number;
}

function buildIndentTree(text: string): DslLineNode[] {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const roots: DslLineNode[] = [];
  const stack: DslLineNode[] = [];

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const expanded = raw.replace(/\t/g, '  ');
    const trimmed = expanded.trim();

    if (!trimmed || trimmed.startsWith('//')) {
      continue;
    }

    const indent = expanded.length - expanded.trimStart().length;
    const item: DslLineNode = {
      indent,
      lineNumber: i + 1,
      raw,
      trimmed,
      children: [],
    };

    while (stack.length > 0 && stack[stack.length - 1].indent >= indent) {
      stack.pop();
    }

    if (stack.length === 0) {
      roots.push(item);
    } else {
      stack[stack.length - 1].children.push(item);
    }

    stack.push(item);
  }

  return roots;
}

function extractTrailingMeta(input: string): {
  text: string;
  customId?: string;
  accent?: NodeAccent;
} {
  let rest = input.trim();
  let customId: string | undefined;
  let accent: NodeAccent | undefined;

  // Allow trailing #id and @accent in either order
  for (let pass = 0; pass < 3; pass++) {
    const idMatch = rest.match(/\s+#([A-Za-z0-9_-]+)$/);
    if (idMatch && !customId) {
      customId = idMatch[1];
      rest = rest.slice(0, idMatch.index).trim();
      continue;
    }

    const accentMatch = rest.match(/\s+@([a-z]+)$/i);
    if (accentMatch && !accent) {
      const candidate = accentMatch[1].toLowerCase() as NodeAccent;
      if (VALID_ACCENTS.has(candidate)) {
        accent = candidate;
        rest = rest.slice(0, accentMatch.index).trim();
        continue;
      }
    }

    break;
  }

  return { text: rest, customId, accent };
}

function parseShapeAndLabel(
  rawSpec: string,
  lineNumber: number,
  errors: ParseError[]
): {
  shape: NodeShape;
  label: string;
  customId?: string;
  accent?: NodeAccent;
} {
  const { text, customId, accent } = extractTrailingMeta(rawSpec);
  let shape: NodeShape = 'process';
  let label = text;

  const prefixMap: Array<[RegExp, NodeShape]> = [
    [/^\[start\]\s*/i, 'start'],
    [/^\[end\]\s*/i, 'end'],
    [/^\[io\]\s*/i, 'io'],
    [/^\[(?:db|database)\]\s*/i, 'database'],
    [/^\[(?:sub|subroutine)\]\s*/i, 'subroutine'],
    [/^\?\s*/, 'decision'],
  ];

  let matchedPrefix = false;
  for (const [regex, mappedShape] of prefixMap) {
    if (regex.test(label)) {
      shape = mappedShape;
      label = label.replace(regex, '').trim();
      matchedPrefix = true;
      break;
    }
  }

  // Also support trailing shape tags like "Simpan ke Database [db]"
  if (!matchedPrefix) {
    const suffixMap: Array<[RegExp, NodeShape]> = [
      [/\s+\[start\]$/i, 'start'],
      [/\s+\[end\]$/i, 'end'],
      [/\s+\[io\]$/i, 'io'],
      [/\s+\[(?:db|database)\]$/i, 'database'],
      [/\s+\[(?:sub|subroutine)\]$/i, 'subroutine'],
    ];
    for (const [regex, mappedShape] of suffixMap) {
      if (regex.test(label)) {
        shape = mappedShape;
        label = label.replace(regex, '').trim();
        break;
      }
    }
  }

  if (!label) {
    errors.push({
      line: lineNumber,
      message: 'Node label is empty — using placeholder.',
      severity: 'warning',
    });
    label = shape === 'start' ? 'Start' : shape === 'end' ? 'End' : 'Untitled Step';
  }

  return { shape, label, customId, accent };
}

function parseJumpTarget(
  raw: string
): { targetId: string; label?: string } | null {
  const trimmed = raw.trim();
  const match = trimmed.match(/^(?:->\s*)?#([A-Za-z0-9_-]+)(?:\s*\(([^)]*)\))?\s*$/);
  if (!match) return null;
  const targetId = match[1];
  const label = match[2]?.trim() || undefined;
  return { targetId, label };
}

export function parseDsl(text: string): ParsedGraph {
  const parseErrors: ParseError[] = [];
  const nodes: FlowNode[] = [];
  const edges: FlowEdge[] = [];
  const pendingJumps: PendingJump[] = [];

  const usedIds = new Set<string>();
  const nodeOrderIndex = new Map<string, number>();
  const edgeKeys = new Set<string>();
  let autoCounter = 1;

  function allocateNodeId(customId: string | undefined, lineNumber: number): string {
    if (customId) {
      if (!usedIds.has(customId)) {
        usedIds.add(customId);
        return customId;
      }
      parseErrors.push({
        line: lineNumber,
        message: `Duplicate anchor #${customId} — auto-renamed.`,
        severity: 'warning',
      });
      let suffix = 2;
      while (usedIds.has(`${customId}_${suffix}`)) {
        suffix++;
      }
      const unique = `${customId}_${suffix}`;
      usedIds.add(unique);
      return unique;
    }

    while (usedIds.has(`n${autoCounter}`)) {
      autoCounter++;
    }
    const id = `n${autoCounter++}`;
    usedIds.add(id);
    return id;
  }

  function addNode(
    specText: string,
    lineNumber: number
  ): { id: string; shape: NodeShape } {
    const parsed = parseShapeAndLabel(specText, lineNumber, parseErrors);
    const id = allocateNodeId(parsed.customId, lineNumber);
    nodeOrderIndex.set(id, nodes.length);
    nodes.push({
      id,
      type: parsed.shape,
      position: { x: 0, y: 0 },
      data: {
        label: parsed.label,
        shape: parsed.shape,
        accent: parsed.accent ?? 'default',
        lineNumber,
      },
    });
    return { id, shape: parsed.shape };
  }

  function addEdge(
    source: string,
    target: string,
    label?: string,
    opts?: { isLoop?: boolean; isSkip?: boolean }
  ) {
    if (!source || !target) return;
    const cleanLabel = label?.trim() || undefined;
    const dedupeKey = `${source}-->${target}::${cleanLabel ?? ''}`;
    if (edgeKeys.has(dedupeKey)) return;
    edgeKeys.add(dedupeKey);

    edges.push({
      id: `e_${source}_${target}_${edges.length + 1}`,
      source,
      target,
      type: 'elk',
      data: {
        label: cleanLabel,
        isLoop: opts?.isLoop ?? false,
        isSkip: opts?.isSkip ?? false,
      },
    });
  }

  function connectTails(tails: TailRef[], targetId: string, overrideLabel?: string) {
    for (const tail of tails) {
      addEdge(tail.nodeId, targetId, overrideLabel ?? tail.edgeLabel);
    }
  }

  function processBlock(items: DslLineNode[], incomingTails: TailRef[]): TailRef[] {
    let currentTails = incomingTails;
    let i = 0;

    while (i < items.length) {
      const item = items[i];
      const trimmed = item.trimmed;

      // 1. Parallel group: consecutive lines starting with "||"
      if (trimmed.startsWith('||')) {
        const parallelGroup: DslLineNode[] = [];
        while (i < items.length && items[i].trimmed.startsWith('||')) {
          parallelGroup.push(items[i]);
          i++;
        }

        const nextTails: TailRef[] = [];
        for (const pItem of parallelGroup) {
          const content = pItem.trimmed.slice(2).trim();
          const jump = parseJumpTarget(content);
          if (jump) {
            for (const tail of currentTails) {
              pendingJumps.push({
                sourceId: tail.nodeId,
                targetId: jump.targetId,
                label: jump.label ?? tail.edgeLabel,
                lineNumber: pItem.lineNumber,
              });
            }
            continue;
          }

          const created = addNode(content, pItem.lineNumber);
          connectTails(currentTails, created.id);

          if (pItem.children.length > 0) {
            const branchTails = processBlock(pItem.children, [{ nodeId: created.id }]);
            if (created.shape !== 'end') {
              nextTails.push(...branchTails);
            }
          } else if (created.shape !== 'end') {
            nextTails.push({ nodeId: created.id });
          }
        }

        currentTails = nextTails;
        continue;
      }

      // 2. Branch group: consecutive lines starting with "- "
      if (/^-\s*/.test(trimmed)) {
        const branchGroup: DslLineNode[] = [];
        while (i < items.length && /^-\s*/.test(items[i].trimmed)) {
          branchGroup.push(items[i]);
          i++;
        }

        const mergedTails: TailRef[] = [];
        for (const bItem of branchGroup) {
          const branchBody = bItem.trimmed.replace(/^-\s*/, '');
          const arrowIdx = branchBody.indexOf('->');

          if (arrowIdx === -1) {
            parseErrors.push({
              line: bItem.lineNumber,
              message: 'Branch syntax should be "- Label -> Target Node".',
              severity: 'warning',
            });
            // Still render gracefully so canvas never breaks mid-typing
            if (branchBody.trim()) {
              const created = addNode(branchBody.trim(), bItem.lineNumber);
              connectTails(currentTails, created.id);
              if (bItem.children.length > 0) {
                mergedTails.push(...processBlock(bItem.children, [{ nodeId: created.id }]));
              } else if (created.shape !== 'end') {
                mergedTails.push({ nodeId: created.id });
              }
            }
            continue;
          }

          const branchLabel = branchBody.slice(0, arrowIdx).trim();
          const rhs = branchBody.slice(arrowIdx + 2).trim();

          if (!rhs) {
            if (bItem.children.length > 0) {
              const labeledTails = currentTails.map((t) => ({
                nodeId: t.nodeId,
                edgeLabel: branchLabel || t.edgeLabel,
              }));
              mergedTails.push(...processBlock(bItem.children, labeledTails));
            } else {
              parseErrors.push({
                line: bItem.lineNumber,
                message: `Branch "${branchLabel || '...'}" is waiting for a target node.`,
                severity: 'warning',
              });
            }
            continue;
          }

          // Direct jump: "- Ya -> #target_id (Optional)"
          if (rhs.startsWith('#')) {
            const jump = parseJumpTarget(rhs);
            if (jump) {
              for (const tail of currentTails) {
                pendingJumps.push({
                  sourceId: tail.nodeId,
                  targetId: jump.targetId,
                  label: jump.label || branchLabel || tail.edgeLabel,
                  lineNumber: bItem.lineNumber,
                });
              }
            } else {
              parseErrors.push({
                line: bItem.lineNumber,
                message: `Invalid jump target "${rhs}". Use #target_id.`,
                severity: 'error',
              });
            }
            continue;
          }

          // Standard inline branch target node
          const created = addNode(rhs, bItem.lineNumber);
          connectTails(currentTails, created.id, branchLabel || undefined);

          if (bItem.children.length > 0) {
            const childTails = processBlock(bItem.children, [{ nodeId: created.id }]);
            if (created.shape !== 'end') {
              mergedTails.push(...childTails);
            }
          } else if (created.shape !== 'end') {
            mergedTails.push({ nodeId: created.id });
          }
        }

        currentTails = mergedTails;
        continue;
      }

      // 3. Explicit jump line: "-> #target_id (Optional Label)"
      if (trimmed.startsWith('->')) {
        const jump = parseJumpTarget(trimmed);
        if (!jump) {
          parseErrors.push({
            line: item.lineNumber,
            message: 'Invalid jump syntax. Use "-> #target_id" or "-> #target_id (Label)".',
            severity: 'warning',
          });
        } else {
          for (const tail of currentTails) {
            pendingJumps.push({
              sourceId: tail.nodeId,
              targetId: jump.targetId,
              label: jump.label ?? tail.edgeLabel,
              lineNumber: item.lineNumber,
            });
          }
        }
        currentTails = [];
        i++;
        continue;
      }

      // 4. Regular node line
      const created = addNode(trimmed, item.lineNumber);
      connectTails(currentTails, created.id);

      if (item.children.length > 0) {
        const childTails = processBlock(item.children, [{ nodeId: created.id }]);
        currentTails = created.shape === 'end' ? [] : childTails;
      } else {
        currentTails = created.shape === 'end' ? [] : [{ nodeId: created.id }];
      }
      i++;
    }

    return currentTails;
  }

  try {
    const tree = buildIndentTree(text);
    processBlock(tree, []);

    // Resolve jumps (loop vs skip)
    for (const jump of pendingJumps) {
      let resolvedTarget = jump.targetId;
      if (!nodeOrderIndex.has(resolvedTarget)) {
        const ciMatch = Array.from(nodeOrderIndex.keys()).find(
          (k) => k.toLowerCase() === resolvedTarget.toLowerCase()
        );
        if (ciMatch) {
          resolvedTarget = ciMatch;
        } else {
          parseErrors.push({
            line: jump.lineNumber,
            message: `Anchor #${jump.targetId} not found in diagram.`,
            severity: 'error',
          });
          continue;
        }
      }

      const srcIdx = nodeOrderIndex.get(jump.sourceId) ?? 0;
      const tgtIdx = nodeOrderIndex.get(resolvedTarget) ?? 0;
      const isLoop = tgtIdx <= srcIdx;
      const isSkip = tgtIdx > srcIdx + 1;

      addEdge(jump.sourceId, resolvedTarget, jump.label, { isLoop, isSkip });
    }
  } catch (err) {
    parseErrors.push({
      line: 1,
      message: err instanceof Error ? err.message : 'Unexpected parser error.',
      severity: 'error',
    });
  }

  return { nodes, edges, parseErrors };
}

export function formatShapePrefix(shape: NodeShape): string {
  switch (shape) {
    case 'start':
      return '[start] ';
    case 'end':
      return '[end] ';
    case 'io':
      return '[io] ';
    case 'database':
      return '[db] ';
    case 'subroutine':
      return '[sub] ';
    case 'decision':
      return '? ';
    case 'process':
    default:
      return '';
  }
}

function formatNodeLine(
  node: SimpleNode,
  needsAnchor: boolean
): string {
  const prefix = formatShapePrefix(node.shape);
  const safeLabel = node.label.replace(/\s+/g, ' ').trim() || 'Step';
  const anchorPart = needsAnchor ? ` #${sanitizeAnchorId(node.id)}` : '';
  const accentPart =
    node.accent && node.accent !== 'default' ? ` @${node.accent}` : '';
  return `${prefix}${safeLabel}${anchorPart}${accentPart}`;
}

function sanitizeAnchorId(id: string): string {
  const cleaned = id.replace(/[^A-Za-z0-9_-]/g, '_');
  return cleaned || 'node';
}

/**
 * Deterministic, round-trip safe serializer: converts structured graph JSON
 * (from AI or canvas state) into clean, idiomatic indentation-based Mini-DSL.
 */
export function serializeToDsl(
  nodes: SimpleNode[],
  edges: SimpleEdge[]
): string {
  if (nodes.length === 0) return '';

  const nodeMap = new Map<string, SimpleNode>();
  const normalizedIds = new Map<string, string>();
  const usedSafeIds = new Set<string>();

  for (const n of nodes) {
    let safeId = sanitizeAnchorId(n.id);
    if (usedSafeIds.has(safeId)) {
      let c = 2;
      while (usedSafeIds.has(`${safeId}_${c}`)) c++;
      safeId = `${safeId}_${c}`;
    }
    usedSafeIds.add(safeId);
    normalizedIds.set(n.id, safeId);
    nodeMap.set(safeId, { ...n, id: safeId });
  }

  const outEdges = new Map<string, SimpleEdge[]>();
  const inEdges = new Map<string, SimpleEdge[]>();

  for (const id of nodeMap.keys()) {
    outEdges.set(id, []);
    inEdges.set(id, []);
  }

  for (const e of edges) {
    const src = normalizedIds.get(e.source);
    const tgt = normalizedIds.get(e.target);
    if (!src || !tgt) continue;
    const normalized: SimpleEdge = {
      source: src,
      target: tgt,
      label: e.label?.trim() || undefined,
      isLoop: e.isLoop,
      isSkip: e.isSkip,
    };
    outEdges.get(src)?.push(normalized);
    inEdges.get(tgt)?.push(normalized);
  }

  // Determine which nodes will definitely need an explicit #id anchor
  const anchoredIds = new Set<string>();
  for (const [id, incoming] of inEdges.entries()) {
    if (incoming.length > 1 || incoming.some((e) => e.isLoop || e.isSkip)) {
      anchoredIds.add(id);
    }
  }
  for (const [id, n] of nodeMap.entries()) {
    if (n.shape === 'start') anchoredIds.add(id);
  }

  const visited = new Set<string>();
  const lines: string[] = [];

  // Pre-compute post-order / reachable sets to find clean fan-in merge nodes
  function findCommonMerge(startIds: string[]): string | null {
    if (startIds.length < 2) return null;
    const reachSets = startIds.map((startId) => {
      const seen = new Set<string>();
      const queue: Array<{ id: string; depth: number }> = [{ id: startId, depth: 0 }];
      const order: string[] = [];
      while (queue.length > 0) {
        const cur = queue.shift()!;
        if (seen.has(cur.id) || cur.depth > 15) continue;
        seen.add(cur.id);
        if (cur.id !== startId) order.push(cur.id);
        for (const e of outEdges.get(cur.id) ?? []) {
          if (!e.isLoop && !seen.has(e.target)) {
            queue.push({ id: e.target, depth: cur.depth + 1 });
          }
        }
      }
      return { seen, order };
    });

    // Pick earliest node reachable from all branches
    const first = reachSets[0];
    for (const candidate of first.order) {
      if (visited.has(candidate)) continue;
      if (reachSets.every((r) => r.seen.has(candidate))) {
        return candidate;
      }
    }
    return null;
  }

  function emitJump(targetId: string, indent: number, label?: string) {
    anchoredIds.add(targetId);
    const pad = ' '.repeat(indent);
    const labelSuffix = label ? ` (${label})` : '';
    lines.push(`${pad}-> #${targetId}${labelSuffix}`);
  }

  function emitChain(
    nodeId: string,
    indent: number,
    stopAtId: string | null,
    inlinePrefix?: string
  ) {
    let currentId: string | null = nodeId;
    let firstPrefix = inlinePrefix;

    while (currentId) {
      if (currentId === stopAtId) {
        return;
      }

      if (visited.has(currentId)) {
        // Already emitted earlier -> emit jump
        if (firstPrefix) {
          lines.push(`${' '.repeat(indent)}${firstPrefix}#${currentId}`);
          firstPrefix = undefined;
        } else {
          emitJump(currentId, indent);
        }
        return;
      }

      const node = nodeMap.get(currentId);
      if (!node) return;
      visited.add(currentId);

      const pad = ' '.repeat(indent);
      const nodeText = formatNodeLine(node, anchoredIds.has(currentId));
      if (firstPrefix) {
        lines.push(`${pad}${firstPrefix}${nodeText}`);
        firstPrefix = undefined;
      } else {
        lines.push(`${pad}${nodeText}`);
      }

      if (node.shape === 'end') return;

      const outgoing: SimpleEdge[] = outEdges.get(currentId) ?? [];
      if (outgoing.length === 0) return;

      // Case A: Decision node or labeled multi-branching
      if (
        node.shape === 'decision' ||
        (outgoing.length > 1 && outgoing.some((e: SimpleEdge) => Boolean(e.label)))
      ) {
        const forwardTargets: string[] = outgoing
          .filter((e: SimpleEdge) => !e.isLoop && !visited.has(e.target))
          .map((e: SimpleEdge) => e.target);
        const mergeTarget: string | null =
          forwardTargets.length >= 2 ? findCommonMerge(forwardTargets) : null;
        const innerStop: string | null = mergeTarget ?? stopAtId;

        for (const edge of outgoing) {
          const branchLabel = edge.label || 'Next';
          const branchIndent = indent + 2;

          if (edge.target === innerStop) {
            if (mergeTarget) {
              // Fallthrough needs explicit jump if branch has no body
              anchoredIds.add(edge.target);
              lines.push(
                `${' '.repeat(branchIndent)}- ${branchLabel} -> #${edge.target}`
              );
            } else {
              lines.push(
                `${' '.repeat(branchIndent)}- ${branchLabel} -> #${edge.target}`
              );
            }
            continue;
          }

          if (edge.isLoop || visited.has(edge.target)) {
            anchoredIds.add(edge.target);
            lines.push(
              `${' '.repeat(branchIndent)}- ${branchLabel} -> #${edge.target}`
            );
            continue;
          }

          const targetNode = nodeMap.get(edge.target);
          if (!targetNode) continue;

          // Emit branch inline "- Label -> Node", with children indented further
          emitBranchFromEdge(edge.target, branchLabel, branchIndent, innerStop);
        }

        if (mergeTarget && mergeTarget !== stopAtId && !visited.has(mergeTarget)) {
          currentId = mergeTarget;
          continue;
        }
        return;
      }

      // Case B: Unlabeled parallel fan-out (>= 2 targets)
      if (outgoing.length > 1) {
        const targets = outgoing.map((e) => e.target);
        const mergeTarget = findCommonMerge(targets);
        const innerStop = mergeTarget ?? stopAtId;

        for (const edge of outgoing) {
          if (visited.has(edge.target)) {
            anchoredIds.add(edge.target);
            lines.push(`${pad}|| -> #${edge.target}`);
          } else {
            emitParallelItem(edge.target, indent, innerStop);
          }
        }

        if (mergeTarget && mergeTarget !== stopAtId && !visited.has(mergeTarget)) {
          currentId = mergeTarget;
          continue;
        }
        return;
      }

      // Case C: Single outgoing edge
      const single = outgoing[0];
      if (single.target === stopAtId) {
        return;
      }

      if (single.isLoop || visited.has(single.target)) {
        emitJump(single.target, indent, single.label);
        return;
      }

      // If target has multiple incoming edges from unrelated nodes and hasn't been visited yet,
      // check if it's better to continue sequentially into it (normal flow!)
      if (single.label) {
        // Preserve edge label cleanly using a single branch or jump if needed
        anchoredIds.add(single.target);
      }

      currentId = single.target;
    }
  }

  function emitBranchFromEdge(
    targetId: string,
    branchLabel: string,
    branchIndent: number,
    stopAtId: string | null
  ) {
    const node = nodeMap.get(targetId);
    if (!node) return;
    visited.add(targetId);

    const pad = ' '.repeat(branchIndent);
    const nodeText = formatNodeLine(node, anchoredIds.has(targetId));
    lines.push(`${pad}- ${branchLabel} -> ${nodeText}`);

    if (node.shape === 'end') return;
    const outgoing = outEdges.get(targetId) ?? [];
    if (outgoing.length === 0) return;

    const childIndent = branchIndent + 2;

    if (
      node.shape === 'decision' ||
      (outgoing.length > 1 && outgoing.some((e) => Boolean(e.label)))
    ) {
      const forwardTargets = outgoing
        .filter((e) => !e.isLoop && !visited.has(e.target))
        .map((e) => e.target);
      const mergeTarget =
        forwardTargets.length >= 2 ? findCommonMerge(forwardTargets) : null;
      const innerStop = mergeTarget ?? stopAtId;

      for (const edge of outgoing) {
        const subLabel = edge.label || 'Next';
        if (edge.isLoop || visited.has(edge.target) || edge.target === innerStop) {
          anchoredIds.add(edge.target);
          lines.push(`${' '.repeat(childIndent)}- ${subLabel} -> #${edge.target}`);
        } else {
          emitBranchFromEdge(edge.target, subLabel, childIndent, innerStop);
        }
      }

      if (mergeTarget && mergeTarget !== stopAtId && !visited.has(mergeTarget)) {
        emitChain(mergeTarget, childIndent, stopAtId);
      }
      return;
    }

    if (outgoing.length > 1) {
      const mergeTarget = findCommonMerge(outgoing.map((e) => e.target));
      const innerStop = mergeTarget ?? stopAtId;
      for (const edge of outgoing) {
        if (visited.has(edge.target)) {
          anchoredIds.add(edge.target);
          lines.push(`${' '.repeat(childIndent)}|| -> #${edge.target}`);
        } else {
          emitParallelItem(edge.target, childIndent, innerStop);
        }
      }
      if (mergeTarget && mergeTarget !== stopAtId && !visited.has(mergeTarget)) {
        emitChain(mergeTarget, childIndent, stopAtId);
      }
      return;
    }

    const single = outgoing[0];
    if (single.target === stopAtId) return;
    if (single.isLoop || visited.has(single.target)) {
      emitJump(single.target, childIndent, single.label);
      return;
    }
    emitChain(single.target, childIndent, stopAtId);
  }

  function emitParallelItem(
    targetId: string,
    indent: number,
    stopAtId: string | null
  ) {
    const node = nodeMap.get(targetId);
    if (!node) return;
    visited.add(targetId);

    const pad = ' '.repeat(indent);
    const nodeText = formatNodeLine(node, anchoredIds.has(targetId));
    lines.push(`${pad}|| ${nodeText}`);

    if (node.shape === 'end') return;
    const outgoing = outEdges.get(targetId) ?? [];
    if (outgoing.length === 0) return;

    const childIndent = indent + 2;
    if (outgoing.length === 1) {
      const single = outgoing[0];
      if (single.target === stopAtId) return;
      if (single.isLoop || visited.has(single.target)) {
        emitJump(single.target, childIndent, single.label);
        return;
      }
      emitChain(single.target, childIndent, stopAtId);
    } else {
      for (const edge of outgoing) {
        if (edge.target === stopAtId) continue;
        if (edge.isLoop || visited.has(edge.target)) {
          emitJump(edge.target, childIndent, edge.label);
        } else {
          emitChain(edge.target, childIndent, stopAtId);
        }
      }
    }
  }

  // Pick root nodes: start shapes first, then zero in-degree nodes
  const roots: string[] = [];
  for (const n of nodeMap.values()) {
    if (n.shape === 'start') roots.push(n.id);
  }
  for (const [id, incoming] of inEdges.entries()) {
    if (incoming.length === 0 && !roots.includes(id)) {
      roots.push(id);
    }
  }
  if (roots.length === 0 && nodeMap.size > 0) {
    roots.push(Array.from(nodeMap.keys())[0]);
  }

  for (const rootId of roots) {
    if (!visited.has(rootId)) {
      if (lines.length > 0) lines.push('');
      emitChain(rootId, 0, null);
    }
  }

  // Emit any remaining unvisited nodes (e.g. disconnected cycles)
  for (const id of nodeMap.keys()) {
    if (!visited.has(id)) {
      if (lines.length > 0) lines.push('');
      emitChain(id, 0, null);
    }
  }

  // Second pass: ensure any newly-discovered anchoredIds actually have #id on their declaration line
  // (e.g. when a back-edge was discovered during DFS).
  // Re-run with finalized anchoredIds for guaranteed consistency!
  const missingAnchor = Array.from(anchoredIds).some(
    (id) => !lines.some((l) => l.includes(`#${id}`) && !l.trim().startsWith('->'))
  );
  if (missingAnchor) {
    visited.clear();
    lines.length = 0;
    for (const rootId of roots) {
      if (!visited.has(rootId)) {
        if (lines.length > 0) lines.push('');
        emitChain(rootId, 0, null);
      }
    }
    for (const id of nodeMap.keys()) {
      if (!visited.has(id)) {
        if (lines.length > 0) lines.push('');
        emitChain(id, 0, null);
      }
    }
  }

  return lines.join('\n');
}

/**
 * Targeted non-destructive DSL line update for inline canvas edits
 * (renaming label, switching shape, or changing accent color) while preserving
 * indentation, comments, branch labels, parallel markers, and #anchors.
 */
export function updateNodeInDsl(
  dslText: string,
  lineNumber: number,
  patch: {
    label?: string;
    shape?: NodeShape;
    accent?: NodeAccent;
  }
): string {
  const lines = dslText.replace(/\r\n/g, '\n').split('\n');
  const idx = lineNumber - 1;
  if (idx < 0 || idx >= lines.length) return dslText;

  const line = lines[idx];
  const leadingSpaces = line.match(/^(\s*)/)?.[1] ?? '';
  let content = line.slice(leadingSpaces.length);

  let structuralPrefix = '';
  if (content.startsWith('||')) {
    structuralPrefix = '|| ';
    content = content.slice(2).trimStart();
  } else if (/^-\s*[^->]+->\s*/.test(content)) {
    const match = content.match(/^(-\s*.*?->\s*)/);
    if (match) {
      structuralPrefix = match[1];
      content = content.slice(match[1].length);
    }
  }

  const dummyErrors: ParseError[] = [];
  const parsed = parseShapeAndLabel(content, lineNumber, dummyErrors);
  const nextShape = patch.shape ?? parsed.shape;
  const nextLabel = (patch.label ?? parsed.label).replace(/\s+/g, ' ').trim() || 'Step';
  const nextAccent = patch.accent ?? parsed.accent ?? 'default';

  const shapePrefix = formatShapePrefix(nextShape);
  const anchorPart = parsed.customId ? ` #${parsed.customId}` : '';
  const accentPart = nextAccent !== 'default' ? ` @${nextAccent}` : '';

  lines[idx] = `${leadingSpaces}${structuralPrefix}${shapePrefix}${nextLabel}${anchorPart}${accentPart}`;
  return lines.join('\n');
}

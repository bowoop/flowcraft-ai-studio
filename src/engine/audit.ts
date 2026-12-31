import type { AuditWarning, FlowEdge, FlowNode } from '@/types/flow';

export function auditFlowchart(nodes: FlowNode[], edges: FlowEdge[]): AuditWarning[] {
  const warnings: AuditWarning[] = [];
  if (nodes.length === 0) return warnings;

  const incomingCount = new Map<string, number>();
  const outgoingCount = new Map<string, number>();

  for (const node of nodes) {
    incomingCount.set(node.id, 0);
    outgoingCount.set(node.id, 0);
  }

  for (const edge of edges) {
    if (outgoingCount.has(edge.source)) {
      outgoingCount.set(edge.source, (outgoingCount.get(edge.source) ?? 0) + 1);
    }
    if (incomingCount.has(edge.target)) {
      incomingCount.set(edge.target, (incomingCount.get(edge.target) ?? 0) + 1);
    }
  }

  const hasStart = nodes.some((n) => n.data.shape === 'start');
  const hasEnd = nodes.some((n) => n.data.shape === 'end');

  if (!hasStart && nodes.length >= 2) {
    warnings.push({
      id: 'missing-start',
      type: 'missing-start',
      message: 'Diagram has no [start] node.',
    });
  }

  if (!hasEnd && nodes.length >= 2) {
    warnings.push({
      id: 'missing-end',
      type: 'missing-end',
      message: 'Diagram has no [end] node.',
    });
  }

  for (const node of nodes) {
    const inDeg = incomingCount.get(node.id) ?? 0;
    const outDeg = outgoingCount.get(node.id) ?? 0;
    const shape = node.data.shape;
    const label = node.data.label || node.id;

    if (shape === 'decision' && outDeg < 2) {
      warnings.push({
        id: `incomplete-decision-${node.id}`,
        nodeId: node.id,
        type: 'incomplete-decision',
        message: `Decision "${label}" has ${outDeg} outgoing branch${outDeg === 1 ? '' : 'es'} (expected at least 2).`,
      });
    }

    if (shape !== 'start' && inDeg === 0 && nodes.length > 1) {
      warnings.push({
        id: `orphan-${node.id}`,
        nodeId: node.id,
        type: 'orphan-node',
        message: `"${label}" has no incoming connection (unreachable node).`,
      });
    }

    if (shape !== 'end' && shape !== 'decision' && outDeg === 0 && nodes.length > 1) {
      warnings.push({
        id: `dead-end-${node.id}`,
        nodeId: node.id,
        type: 'dead-end',
        message: `"${label}" is a dead-end (no outgoing connection to next step or [end]).`,
      });
    }
  }

  return warnings;
}

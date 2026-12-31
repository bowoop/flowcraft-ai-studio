'use client';

import React, { memo } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  type EdgeProps,
} from '@xyflow/react';
import { useFlowStore } from '@/store/useFlowStore';
import { THEMES } from '@/lib/themes';
import type { ElkPoint, FlowEdge } from '@/types/flow';

const CORNER_RADIUS = 8;

function buildRoundedOrthogonalPath(points: ElkPoint[]): string {
  if (points.length < 2) return '';
  if (points.length === 2) {
    return `M ${points[0].x} ${points[0].y} L ${points[1].x} ${points[1].y}`;
  }

  // Deduplicate consecutive identical points
  const cleaned: ElkPoint[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const prev = cleaned[cleaned.length - 1];
    const cur = points[i];
    if (Math.hypot(cur.x - prev.x, cur.y - prev.y) > 0.5) {
      cleaned.push(cur);
    }
  }

  if (cleaned.length < 2) return '';
  if (cleaned.length === 2) {
    return `M ${cleaned[0].x} ${cleaned[0].y} L ${cleaned[1].x} ${cleaned[1].y}`;
  }

  let d = `M ${cleaned[0].x} ${cleaned[0].y}`;

  for (let i = 1; i < cleaned.length - 1; i++) {
    const prev = cleaned[i - 1];
    const curr = cleaned[i];
    const next = cleaned[i + 1];

    const v1x = curr.x - prev.x;
    const v1y = curr.y - prev.y;
    const len1 = Math.hypot(v1x, v1y);

    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const len2 = Math.hypot(v2x, v2y);

    if (len1 < 0.5 || len2 < 0.5) {
      d += ` L ${curr.x} ${curr.y}`;
      continue;
    }

    const r = Math.min(CORNER_RADIUS, len1 / 2, len2 / 2);
    const beforeX = curr.x - (v1x / len1) * r;
    const beforeY = curr.y - (v1y / len1) * r;
    const afterX = curr.x + (v2x / len2) * r;
    const afterY = curr.y + (v2y / len2) * r;

    d += ` L ${beforeX} ${beforeY} Q ${curr.x} ${curr.y} ${afterX} ${afterY}`;
  }

  const last = cleaned[cleaned.length - 1];
  d += ` L ${last.x} ${last.y}`;
  return d;
}

function findPolylineMidpoint(points: ElkPoint[]): ElkPoint {
  if (points.length === 0) return { x: 0, y: 0 };
  if (points.length === 1) return points[0];

  // Prefer the midpoint of the longest segment for cleanest pill placement
  let bestLen = -1;
  let bestMid: ElkPoint = {
    x: (points[0].x + points[points.length - 1].x) / 2,
    y: (points[0].y + points[points.length - 1].y) / 2,
  };

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len > bestLen) {
      bestLen = len;
      bestMid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    }
  }

  return bestMid;
}

function ElkEdgeComponent({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  selected,
}: EdgeProps<FlowEdge>) {
  const themeId = useFlowStore((s) => s.theme);
  const theme = THEMES[themeId] ?? THEMES['canva-clean'];

  const isLoop = Boolean(data?.isLoop);
  const label = data?.label?.trim();
  const sections = data?.elkSections;

  let edgePath = '';
  let labelX = (sourceX + targetX) / 2;
  let labelY = (sourceY + targetY) / 2;

  if (sections && sections.length > 0) {
    const section = sections[0];
    const pts: ElkPoint[] = [
      section.startPoint,
      ...(section.bendPoints ?? []),
      section.endPoint,
    ];
    edgePath = buildRoundedOrthogonalPath(pts);

    if (data?.elkLabelPos) {
      labelX = data.elkLabelPos.x;
      labelY = data.elkLabelPos.y;
    } else {
      const mid = findPolylineMidpoint(pts);
      labelX = mid.x;
      labelY = mid.y;
    }
  } else {
    const [fallbackPath, lx, ly] = getSmoothStepPath({
      sourceX,
      sourceY,
      sourcePosition,
      targetX,
      targetY,
      targetPosition,
      borderRadius: CORNER_RADIUS,
    });
    edgePath = fallbackPath;
    labelX = lx;
    labelY = ly;
  }

  const strokeColor = selected
    ? theme.selectionRing
    : isLoop
    ? theme.loopEdgeColor
    : theme.edgeColor;

  const markerId = `flow-arrow-${id}`;

  return (
    <>
      <defs>
        <marker
          id={markerId}
          viewBox="0 0 12 12"
          refX="10"
          refY="6"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M 1 1.5 L 10.5 6 L 1 10.5 z" fill={strokeColor} />
        </marker>
      </defs>

      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={`url(#${markerId})`}
        style={{
          stroke: strokeColor,
          strokeWidth: selected ? 2.4 : isLoop ? 2 : 1.85,
          strokeDasharray: isLoop ? '6 4' : undefined,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          transition: 'stroke 150ms ease, stroke-width 150ms ease',
        }}
      />

      {label && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              pointerEvents: 'all',
              backgroundColor: theme.edgeLabelBg,
              borderColor: isLoop ? theme.loopEdgeColor : theme.edgeLabelBorder,
              color: isLoop ? theme.loopEdgeColor : theme.edgeLabelText,
            }}
            className="nodrag nopan px-2.5 py-0.5 rounded-full border text-[11px] font-medium shadow-xs leading-tight whitespace-nowrap select-none"
          >
            {label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

export const ElkEdge = memo(ElkEdgeComponent);

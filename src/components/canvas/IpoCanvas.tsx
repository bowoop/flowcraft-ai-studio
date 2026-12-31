'use client';

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Maximize2, Minus, Plus } from 'lucide-react';
import { useFlowStore } from '@/store/useFlowStore';
import { THEMES } from '@/lib/themes';
import type { IpoRow, ThemeId } from '@/types/flow';
import { cn } from '@/lib/utils';

interface IpoThemeSpec {
  id: ThemeId;
  radius: string;
  showStageNumbers: boolean;
  openRule: boolean;
  canvasBg: string;
  headerInputBg: string;
  headerInputBorder: string;
  headerInputText: string;
  headerProcessBg: string;
  headerProcessBorder: string;
  headerProcessText: string;
  headerOutputBg: string;
  headerOutputBorder: string;
  headerOutputText: string;
  divider: string;
  cardBg: string;
  cardBorder: string;
  cardBorderWidth: string;
  cardShadow: string;
  cardText: string;
  mutedText: string;
  inputBg: string;
  inputBorder: string;
  outputBg: string;
  outputBorder: string;
  processAccentBar: string;
  processHeaderBg: string;
  processHeaderText: string;
  processHeaderBorder: string;
  stageNumColor: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  solidArrow: string;
  dashedArrow: string;
  rowSeparator: string;
}

function getIpoThemeSpec(themeId: ThemeId): IpoThemeSpec {
  switch (themeId) {
    case 'academic-mono':
      return {
        id: 'academic-mono',
        radius: 'rounded-none',
        showStageNumbers: true,
        openRule: false,
        canvasBg: '#FFFFFF',
        headerInputBg: '#FFFFFF',
        headerInputBorder: '#18181B',
        headerInputText: '#09090B',
        headerProcessBg: '#18181B',
        headerProcessBorder: '#18181B',
        headerProcessText: '#FFFFFF',
        headerOutputBg: '#FFFFFF',
        headerOutputBorder: '#18181B',
        headerOutputText: '#09090B',
        divider: '#18181B',
        cardBg: '#FFFFFF',
        cardBorder: '#18181B',
        cardBorderWidth: '1.25px',
        cardShadow: 'none',
        cardText: '#09090B',
        mutedText: '#27272A',
        inputBg: '#FFFFFF',
        inputBorder: '#18181B',
        outputBg: '#F4F4F5',
        outputBorder: '#18181B',
        processAccentBar: '#18181B',
        processHeaderBg: '#FAFAFA',
        processHeaderText: '#09090B',
        processHeaderBorder: '#18181B',
        stageNumColor: '#18181B',
        badgeBg: '#18181B',
        badgeBorder: '#18181B',
        badgeText: '#FFFFFF',
        solidArrow: '#18181B',
        dashedArrow: '#3F3F46',
        rowSeparator: 'transparent',
      };

    case 'corporate-slate':
      return {
        id: 'corporate-slate',
        radius: 'rounded-[3px]',
        showStageNumbers: true,
        openRule: false,
        canvasBg: '#F8FAFC',
        headerInputBg: '#FFFFFF',
        headerInputBorder: '#CBD5E1',
        headerInputText: '#334155',
        headerProcessBg: '#0F172A',
        headerProcessBorder: '#0F172A',
        headerProcessText: '#FFFFFF',
        headerOutputBg: '#FFFFFF',
        headerOutputBorder: '#CBD5E1',
        headerOutputText: '#334155',
        divider: '#CBD5E1',
        cardBg: '#FFFFFF',
        cardBorder: '#CBD5E1',
        cardBorderWidth: '1px',
        cardShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
        cardText: '#0F172A',
        mutedText: '#475569',
        inputBg: '#FFFFFF',
        inputBorder: '#CBD5E1',
        outputBg: '#F1F5F9',
        outputBorder: '#94A3B8',
        processAccentBar: '#1E3A5F',
        processHeaderBg: '#FFFFFF',
        processHeaderText: '#0F172A',
        processHeaderBorder: '#E2E8F0',
        stageNumColor: '#1E3A5F',
        badgeBg: '#0F172A',
        badgeBorder: '#0F172A',
        badgeText: '#F8FAFC',
        solidArrow: '#475569',
        dashedArrow: '#64748B',
        rowSeparator: 'transparent',
      };

    case 'warm-notion':
      return {
        id: 'warm-notion',
        radius: 'rounded-[4px]',
        showStageNumbers: true,
        openRule: true,
        canvasBg: '#FAF8F5',
        headerInputBg: 'transparent',
        headerInputBorder: 'transparent',
        headerInputText: '#78716C',
        headerProcessBg: 'transparent',
        headerProcessBorder: 'transparent',
        headerProcessText: '#9A3412',
        headerOutputBg: 'transparent',
        headerOutputBorder: 'transparent',
        headerOutputText: '#78716C',
        divider: '#D6D0C4',
        cardBg: 'transparent',
        cardBorder: 'transparent',
        cardBorderWidth: '0px',
        cardShadow: 'none',
        cardText: '#292524',
        mutedText: '#57534E',
        inputBg: '#F5F0E8',
        inputBorder: '#E7E0D4',
        outputBg: '#F5F0E8',
        outputBorder: '#E7E0D4',
        processAccentBar: '#C2410C',
        processHeaderBg: 'transparent',
        processHeaderText: '#1C1917',
        processHeaderBorder: '#E7E0D4',
        stageNumColor: '#C2410C',
        badgeBg: '#7C2D12',
        badgeBorder: '#7C2D12',
        badgeText: '#FFFDF9',
        solidArrow: '#78716C',
        dashedArrow: '#A8A29E',
        rowSeparator: '#E7E0D4',
      };

    case 'midnight-pro':
      return {
        id: 'midnight-pro',
        radius: 'rounded-lg',
        showStageNumbers: true,
        openRule: false,
        canvasBg: '#0B1120',
        headerInputBg: '#0F172A',
        headerInputBorder: '#334155',
        headerInputText: '#38BDF8',
        headerProcessBg: '#1E293B',
        headerProcessBorder: '#38BDF8',
        headerProcessText: '#F8FAFC',
        headerOutputBg: '#0F172A',
        headerOutputBorder: '#334155',
        headerOutputText: '#34D399',
        divider: '#1E293B',
        cardBg: '#131C2E',
        cardBorder: '#334155',
        cardBorderWidth: '1px',
        cardShadow: '0 4px 16px rgba(0, 0, 0, 0.35)',
        cardText: '#F1F5F9',
        mutedText: '#CBD5E1',
        inputBg: '#0F172A',
        inputBorder: '#1E3A5F',
        outputBg: '#0A2520',
        outputBorder: '#065F46',
        processAccentBar: '#38BDF8',
        processHeaderBg: '#182438',
        processHeaderText: '#F8FAFC',
        processHeaderBorder: '#243248',
        stageNumColor: '#38BDF8',
        badgeBg: '#065F46',
        badgeBorder: '#10B981',
        badgeText: '#ECFDF5',
        solidArrow: '#94A3B8',
        dashedArrow: '#38BDF8',
        rowSeparator: 'transparent',
      };

    case 'canva-clean':
    default:
      return {
        id: 'canva-clean',
        radius: 'rounded-xl',
        showStageNumbers: true,
        openRule: false,
        canvasBg: '#F8FAFC',
        headerInputBg: '#F0F9FF',
        headerInputBorder: '#BAE6FD',
        headerInputText: '#0369A1',
        headerProcessBg: '#4F46E5',
        headerProcessBorder: '#4F46E5',
        headerProcessText: '#FFFFFF',
        headerOutputBg: '#ECFDF5',
        headerOutputBorder: '#A7F3D0',
        headerOutputText: '#047857',
        divider: '#E2E8F0',
        cardBg: '#FFFFFF',
        cardBorder: '#E2E8F0',
        cardBorderWidth: '1px',
        cardShadow: '0 3px 12px rgba(15, 23, 42, 0.05)',
        cardText: '#1E293B',
        mutedText: '#475569',
        inputBg: '#F0F9FF',
        inputBorder: '#BAE6FD',
        outputBg: '#ECFDF5',
        outputBorder: '#A7F3D0',
        processAccentBar: '#4F46E5',
        processHeaderBg: '#EEF2FF',
        processHeaderText: '#312E81',
        processHeaderBorder: '#E0E7FF',
        stageNumColor: '#4F46E5',
        badgeBg: '#059669',
        badgeBorder: '#059669',
        badgeText: '#FFFFFF',
        solidArrow: '#64748B',
        dashedArrow: '#6366F1',
        rowSeparator: 'transparent',
      };
  }
}

/** Minimal safe inline formatter for **bold** and *italic* inside IPO cards */
function renderRichText(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

/** Compute element box relative to an ancestor root WITHOUT transform/animation distortion */
function getOffsetRect(
  el: HTMLElement,
  root: HTMLElement
): { left: number; top: number; right: number; bottom: number; cx: number; cy: number } {
  let left = 0;
  let top = 0;
  let cur: HTMLElement | null = el;
  while (cur && cur !== root) {
    left += cur.offsetLeft;
    top += cur.offsetTop;
    cur = cur.offsetParent as HTMLElement | null;
  }
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  return {
    left,
    top,
    right: left + w,
    bottom: top + h,
    cx: left + w / 2,
    cy: top + h / 2,
  };
}

interface DashedPath {
  key: string;
  d: string;
}

export function IpoCanvas() {
  const ipoHeaders = useFlowStore((s) => s.ipoHeaders);
  const ipoRows = useFlowStore((s) => s.ipoRows);
  const themeId = useFlowStore((s) => s.theme);
  const theme = THEMES[themeId] ?? THEMES['canva-clean'];
  const spec = getIpoThemeSpec(themeId);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const inputRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const outputRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const [zoom, setZoom] = useState(0.9);
  const [svgSize, setSvgSize] = useState({ w: 1180, h: 680 });
  const [dashedPaths, setDashedPaths] = useState<DashedPath[]>([]);

  const computeConnectors = useCallback(() => {
    const root = rootRef.current;
    if (!root) return;

    const width = root.offsetWidth;
    const height = root.offsetHeight;
    setSvgSize({ w: Math.max(200, width), h: Math.max(200, height) });

    const paths: DashedPath[] = [];
    const rowIndexMap = new Map<string, number>();
    ipoRows.forEach((r, idx) => rowIndexMap.set(r.id, idx));

    const maxRailX = width - 22;

    for (let i = 0; i < ipoRows.length; i++) {
      const targetRow = ipoRows[i];
      const sources = targetRow.connectFrom ?? [];
      if (sources.length === 0) continue;

      const targetInputEl = inputRefs.current.get(targetRow.id);
      const targetRowEl = rowRefs.current.get(targetRow.id);
      if (!targetInputEl || !targetRowEl) continue;

      const tInput = getOffsetRect(targetInputEl, root);
      const tRow = getOffsetRect(targetRowEl, root);

      // Find exact midpoint of the EMPTY corridor directly ABOVE the target row
      let corridorY = tRow.top - 18;
      if (i > 0) {
        const prevRowEl = rowRefs.current.get(ipoRows[i - 1].id);
        if (prevRowEl) {
          const pRow = getOffsetRect(prevRowEl, root);
          corridorY = (pRow.bottom + tRow.top) / 2;
        }
      }

      for (let sIdx = 0; sIdx < sources.length; sIdx++) {
        const srcId = sources[sIdx];
        const srcOutputEl = outputRefs.current.get(srcId);
        if (!srcOutputEl) continue;

        const sOutput = getOffsetRect(srcOutputEl, root);
        const srcRowIdx = rowIndexMap.get(srcId) ?? 0;
        const rowSpan = Math.max(1, i - srcRowIdx);

        // Give multi-row jump rails a slight horizontal offset so parallel lines never overlap
        const railOffset = rowSpan > 1 ? 14 + (rowSpan - 1) * 10 : 22;
        const railX = Math.min(maxRailX, sOutput.right + railOffset);

        const startX = sOutput.right + 1;
        const startY = sOutput.cy;
        const endX = tInput.cx;
        const endY = tInput.top - 3;

        // Clean orthogonal route: right -> down through gutter -> left across empty corridor -> down into INPUT top
        const d =
          rowSpan === 1 && Math.abs(corridorY - startY) < 4
            ? `M ${startX} ${startY} L ${railX} ${startY} L ${railX} ${corridorY} L ${endX} ${corridorY} L ${endX} ${endY}`
            : `M ${startX} ${startY} L ${railX} ${startY} L ${railX} ${corridorY} L ${endX} ${corridorY} L ${endX} ${endY}`;

        paths.push({
          key: `${srcId}->${targetRow.id}`,
          d,
        });
      }
    }

    setDashedPaths(paths);
  }, [ipoRows]);

  useLayoutEffect(() => {
    computeConnectors();
    const t = window.setTimeout(computeConnectors, 60);
    return () => window.clearTimeout(t);
  }, [computeConnectors, themeId]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const ro = new ResizeObserver(() => {
      requestAnimationFrame(computeConnectors);
    });
    ro.observe(root);
    window.addEventListener('resize', computeConnectors);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', computeConnectors);
    };
  }, [computeConnectors]);

  const handleFit = useCallback(() => {
    const container = scrollContainerRef.current;
    const root = rootRef.current;
    if (!container || !root) return;
    const cw = container.clientWidth - 48;
    const ch = container.clientHeight - 48;
    const rw = root.offsetWidth || 1180;
    const rh = root.offsetHeight || 680;
    const nextZoom = Math.min(1.08, Math.max(0.45, Math.min(cw / rw, ch / rh)));
    setZoom(Number(nextZoom.toFixed(2)));
  }, []);

  useEffect(() => {
    const t = window.setTimeout(handleFit, 60);
    return () => window.clearTimeout(t);
  }, [ipoRows.length, handleFit]);

  return (
    <div
      ref={scrollContainerRef}
      className="relative w-full h-full overflow-auto flex items-start justify-center p-6 transition-colors duration-200"
      style={{
        backgroundColor: spec.canvasBg,
        backgroundImage:
          themeId === 'academic-mono'
            ? 'none'
            : `radial-gradient(${theme.dotColor} 1px, transparent 1px)`,
        backgroundSize: '20px 20px',
      }}
    >
      {/* Scaled wrapper — NO transition-transform so measurements are always exact */}
      <div
        style={{
          transform: `scale(${zoom})`,
          transformOrigin: 'top center',
        }}
      >
        <div
          id="ipo-export-root"
          ref={rootRef}
          className="relative w-[1180px] pl-10 pr-16 pt-8 pb-10 select-text"
          style={{
            backgroundColor: spec.canvasBg,
            color: spec.cardText,
          }}
        >
          {/* SVG Overlay for Dashed Carry-Over / Merge Connectors (inside export root!) */}
          <svg
            width={svgSize.w}
            height={svgSize.h}
            viewBox={`0 0 ${svgSize.w} ${svgSize.h}`}
            className="absolute inset-0 pointer-events-none z-10 overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <marker
                id="ipo-dashed-arrow"
                viewBox="0 0 10 10"
                refX="8.5"
                refY="5"
                markerWidth="6.5"
                markerHeight="6.5"
                orient="auto"
              >
                <path d="M 1 1.5 L 9 5 L 1 8.5 z" fill={spec.dashedArrow} />
              </marker>
            </defs>

            {dashedPaths.map((p) => (
              <path
                key={p.key}
                d={p.d}
                fill="none"
                stroke={spec.dashedArrow}
                strokeWidth={themeId === 'academic-mono' ? 1.25 : 1.5}
                strokeDasharray="5 4"
                strokeLinejoin="round"
                markerEnd="url(#ipo-dashed-arrow)"
              />
            ))}
          </svg>

          {/* Column Headers */}
          <div className="grid grid-cols-[235px_34px_1fr_34px_205px] items-center mb-3 relative z-20">
            <div className="flex justify-center">
              <div
                className={cn(
                  'w-[164px] py-2 text-center text-[12px] font-bold tracking-[0.12em] uppercase',
                  spec.radius
                )}
                style={{
                  backgroundColor: spec.headerInputBg,
                  border: spec.openRule
                    ? 'none'
                    : `${spec.cardBorderWidth} solid ${spec.headerInputBorder}`,
                  color: spec.headerInputText,
                }}
              >
                {ipoHeaders[0]}
              </div>
            </div>
            <div />
            <div className="flex justify-center">
              <div
                className={cn(
                  'w-[180px] py-2 text-center text-[12px] font-bold tracking-[0.12em] uppercase',
                  spec.radius
                )}
                style={{
                  backgroundColor: spec.headerProcessBg,
                  border: spec.openRule
                    ? 'none'
                    : `${spec.cardBorderWidth} solid ${spec.headerProcessBorder}`,
                  color: spec.headerProcessText,
                }}
              >
                {ipoHeaders[1]}
              </div>
            </div>
            <div />
            <div className="flex justify-center">
              <div
                className={cn(
                  'w-[164px] py-2 text-center text-[12px] font-bold tracking-[0.12em] uppercase',
                  spec.radius
                )}
                style={{
                  backgroundColor: spec.headerOutputBg,
                  border: spec.openRule
                    ? 'none'
                    : `${spec.cardBorderWidth} solid ${spec.headerOutputBorder}`,
                  color: spec.headerOutputText,
                }}
              >
                {ipoHeaders[2]}
              </div>
            </div>
          </div>

          {/* Crisp Header Rule */}
          <div
            className="w-full mb-8"
            style={{
              height: themeId === 'academic-mono' ? '1.5px' : '1px',
              backgroundColor: spec.divider,
            }}
          />

          {/* Matrix Rows with generous empty gap (gap-11 = 44px) for clean dashed corridor */}
          <div className="flex flex-col gap-11 relative z-20">
            {ipoRows.length === 0 ? (
              <div className="py-16 text-center text-sm opacity-60">
                Tambahkan blok <code className="font-mono">=== row_id</code> di editor sebelah kiri, atau gunakan <strong>AI Generate / Revise</strong> untuk membuat diagram IPO.
              </div>
            ) : (
              ipoRows.map((row: IpoRow, rowIdx: number) => (
                <div
                  key={row.id}
                  ref={(el) => {
                    if (el) rowRefs.current.set(row.id, el);
                    else rowRefs.current.delete(row.id);
                  }}
                  className={cn(
                    'grid grid-cols-[235px_34px_1fr_34px_205px] items-center relative',
                    spec.openRule && rowIdx > 0 && 'pt-1'
                  )}
                >
                  {/* Column 1: INPUT */}
                  <div
                    ref={(el) => {
                      if (el) inputRefs.current.set(row.id, el);
                      else inputRefs.current.delete(row.id);
                    }}
                    className={cn(
                      'px-4 py-3.5 text-center text-[12.5px] leading-relaxed whitespace-pre-line break-words',
                      spec.radius
                    )}
                    style={{
                      backgroundColor: spec.inputBg,
                      border: `${spec.openRule ? '1px' : spec.cardBorderWidth} solid ${spec.inputBorder}`,
                      boxShadow: spec.openRule ? 'none' : spec.cardShadow,
                      color: spec.cardText,
                    }}
                  >
                    {renderRichText(row.input || '—')}
                  </div>

                  {/* Solid Arrow: INPUT -> PROSES */}
                  <div className="flex items-center justify-center">
                    <svg
                      width="28"
                      height="14"
                      viewBox="0 0 28 14"
                      className="overflow-visible"
                      aria-hidden="true"
                    >
                      <line
                        x1="0"
                        y1="7"
                        x2="21"
                        y2="7"
                        stroke={spec.solidArrow}
                        strokeWidth={themeId === 'academic-mono' ? '1.25' : '1.5'}
                      />
                      <polygon
                        points="19.5,3 27.5,7 19.5,11"
                        fill={spec.solidArrow}
                      />
                    </svg>
                  </div>

                  {/* Column 2: PROSES */}
                  <div
                    className={cn('overflow-hidden', spec.radius)}
                    style={{
                      backgroundColor: spec.cardBg,
                      border: spec.openRule
                        ? 'none'
                        : `${spec.cardBorderWidth} solid ${spec.cardBorder}`,
                      borderBottom: spec.openRule
                        ? `1px solid ${spec.rowSeparator}`
                        : `${spec.cardBorderWidth} solid ${spec.cardBorder}`,
                      boxShadow: spec.cardShadow,
                    }}
                  >
                    <div
                      className="px-4 py-2.5 flex items-center gap-2.5"
                      style={{
                        backgroundColor: spec.processHeaderBg,
                        borderBottom:
                          row.processBody && !spec.openRule
                            ? `1px solid ${spec.processHeaderBorder}`
                            : 'none',
                        color: spec.processHeaderText,
                      }}
                    >
                      {spec.showStageNumbers && (
                        <span
                          className="text-[11px] font-mono font-bold tracking-tight shrink-0 opacity-85"
                          style={{ color: spec.stageNumColor }}
                        >
                          {String(rowIdx + 1).padStart(2, '0')}
                        </span>
                      )}
                      <span className="text-[13.5px] font-bold leading-snug">
                        {row.processTitle}
                      </span>
                    </div>

                    {row.processBody && (
                      <div
                        className={cn(
                          'px-4 pb-3 text-[12.5px] leading-relaxed whitespace-pre-line break-words',
                          spec.openRule ? 'pt-0.5' : 'pt-2.5'
                        )}
                        style={{ color: spec.mutedText }}
                      >
                        {row.processBody.split('\n').map((line, i) => (
                          <div key={i} className="text-left">
                            {renderRichText(line)}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Solid Arrow: PROSES -> OUTPUT */}
                  <div className="flex items-center justify-center">
                    <svg
                      width="28"
                      height="14"
                      viewBox="0 0 28 14"
                      className="overflow-visible"
                      aria-hidden="true"
                    >
                      <line
                        x1="0"
                        y1="7"
                        x2="21"
                        y2="7"
                        stroke={spec.solidArrow}
                        strokeWidth={themeId === 'academic-mono' ? '1.25' : '1.5'}
                      />
                      <polygon
                        points="19.5,3 27.5,7 19.5,11"
                        fill={spec.solidArrow}
                      />
                    </svg>
                  </div>

                  {/* Column 3: OUTPUT (+ Optional Goal Badge) */}
                  <div className="flex flex-col gap-2">
                    <div
                      ref={(el) => {
                        if (el) outputRefs.current.set(row.id, el);
                        else outputRefs.current.delete(row.id);
                      }}
                      className={cn(
                        'px-4 py-3 text-center text-[12.5px] font-bold leading-snug whitespace-pre-line break-words',
                        spec.radius
                      )}
                      style={{
                        backgroundColor: spec.outputBg,
                        border: `${spec.openRule ? '1px' : spec.cardBorderWidth} solid ${spec.outputBorder}`,
                        boxShadow: spec.openRule ? 'none' : spec.cardShadow,
                        color: spec.cardText,
                      }}
                    >
                      {renderRichText(row.output || '—')}
                    </div>

                    {row.outputBadge && (
                      <div
                        className={cn(
                          'px-3 py-1.5 text-center text-[11px] font-semibold tracking-wide leading-tight',
                          spec.radius
                        )}
                        style={{
                          backgroundColor: spec.badgeBg,
                          border: `1px solid ${spec.badgeBorder}`,
                          color: spec.badgeText,
                        }}
                      >
                        {row.outputBadge}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Floating Bottom-Right Zoom Controls */}
      <div
        className={cn(
          'no-export fixed bottom-4 right-4 z-30 flex items-center gap-1 rounded-xl border p-1 shadow-md backdrop-blur-md',
          theme.isDark
            ? 'bg-slate-900/90 border-slate-700 text-slate-200'
            : 'bg-white/90 border-slate-200 text-slate-700'
        )}
      >
        <button
          type="button"
          title="Zoom Out"
          onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.1).toFixed(2))))}
          className={cn(
            'p-1.5 rounded-lg transition-colors cursor-pointer',
            theme.isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
          )}
        >
          <Minus className="w-4 h-4" />
        </button>
        <span className="px-1.5 text-[11px] font-mono min-w-[42px] text-center">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          title="Zoom In"
          onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.1).toFixed(2))))}
          className={cn(
            'p-1.5 rounded-lg transition-colors cursor-pointer',
            theme.isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
          )}
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          title="Fit Width"
          onClick={handleFit}
          className={cn(
            'p-1.5 rounded-lg transition-colors cursor-pointer',
            theme.isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
          )}
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

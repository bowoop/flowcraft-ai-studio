'use client';

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Maximize2, Minus, Plus } from 'lucide-react';
import { useFlowStore } from '@/store/useFlowStore';
import { THEMES } from '@/lib/themes';
import type { IpoRow, ThemeId } from '@/types/flow';
import { cn } from '@/lib/utils';

interface IpoPalette {
  headerBg: string;
  headerBorder: string;
  headerText: string;
  processHeaderBg: string;
  processHeaderBorder: string;
  processHeaderText: string;
  cardBg: string;
  cardBorder: string;
  cardText: string;
  mutedText: string;
  ioBg: string;
  badgeBg: string;
  badgeText: string;
  divider: string;
  solidArrow: string;
  dashedArrow: string;
  processStripBg: string;
}

function getIpoPalette(themeId: ThemeId): IpoPalette {
  switch (themeId) {
    case 'academic-mono':
      return {
        headerBg: '#F4F4F5',
        headerBorder: '#18181B',
        headerText: '#09090B',
        processHeaderBg: '#18181B',
        processHeaderBorder: '#18181B',
        processHeaderText: '#FFFFFF',
        cardBg: '#FFFFFF',
        cardBorder: '#18181B',
        cardText: '#09090B',
        mutedText: '#3F3F46',
        ioBg: '#FAFAFA',
        badgeBg: '#18181B',
        badgeText: '#FFFFFF',
        divider: '#A1A1AA',
        solidArrow: '#18181B',
        dashedArrow: '#52525B',
        processStripBg: '#E4E4E7',
      };
    case 'corporate-slate':
      return {
        headerBg: '#EFF6FF',
        headerBorder: '#1E293B',
        headerText: '#0F172A',
        processHeaderBg: '#1E3A5F',
        processHeaderBorder: '#1E3A5F',
        processHeaderText: '#FFFFFF',
        cardBg: '#FFFFFF',
        cardBorder: '#334155',
        cardText: '#0F172A',
        mutedText: '#334155',
        ioBg: '#F1F5F9',
        badgeBg: '#1E3A5F',
        badgeText: '#FFFFFF',
        divider: '#CBD5E1',
        solidArrow: '#0F172A',
        dashedArrow: '#64748B',
        processStripBg: '#E2E8F0',
      };
    case 'warm-notion':
      return {
        headerBg: '#FEF3C7',
        headerBorder: '#78716C',
        headerText: '#292524',
        processHeaderBg: '#7C2D12',
        processHeaderBorder: '#7C2D12',
        processHeaderText: '#FFFDF9',
        cardBg: '#FFFDF9',
        cardBorder: '#A8A29E',
        cardText: '#292524',
        mutedText: '#57534E',
        ioBg: '#F5F0E8',
        badgeBg: '#7C2D12',
        badgeText: '#FFFDF9',
        divider: '#D6D0C4',
        solidArrow: '#44403C',
        dashedArrow: '#78716C',
        processStripBg: '#FFEDD5',
      };
    case 'midnight-pro':
      return {
        headerBg: '#1E293B',
        headerBorder: '#475569',
        headerText: '#F1F5F9',
        processHeaderBg: '#0EA5E9',
        processHeaderBorder: '#38BDF8',
        processHeaderText: '#0B1120',
        cardBg: '#0F172A',
        cardBorder: '#475569',
        cardText: '#F1F5F9',
        mutedText: '#CBD5E1',
        ioBg: '#1E293B',
        badgeBg: '#1D4ED8',
        badgeText: '#FFFFFF',
        divider: '#334155',
        solidArrow: '#E2E8F0',
        dashedArrow: '#94A3B8',
        processStripBg: '#1E293B',
      };
    case 'canva-clean':
    default:
      return {
        headerBg: '#EEF2FF',
        headerBorder: '#334155',
        headerText: '#1E293B',
        processHeaderBg: '#1E3A5F',
        processHeaderBorder: '#1E3A5F',
        processHeaderText: '#FFFFFF',
        cardBg: '#FFFFFF',
        cardBorder: '#334155',
        cardText: '#0F172A',
        mutedText: '#1E293B',
        ioBg: '#F1F5F9',
        badgeBg: '#1E3A5F',
        badgeText: '#FFFFFF',
        divider: '#CBD5E1',
        solidArrow: '#0F172A',
        dashedArrow: '#64748B',
        processStripBg: '#E2E8F0',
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

interface DashedPath {
  key: string;
  d: string;
}

export function IpoCanvas() {
  const ipoHeaders = useFlowStore((s) => s.ipoHeaders);
  const ipoRows = useFlowStore((s) => s.ipoRows);
  const themeId = useFlowStore((s) => s.theme);
  const theme = THEMES[themeId] ?? THEMES['canva-clean'];
  const palette = getIpoPalette(themeId);
  const isSharp = themeId === 'academic-mono';

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const outputRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const [zoom, setZoom] = useState(0.92);
  const [svgSize, setSvgSize] = useState({ w: 1200, h: 600 });
  const [dashedPaths, setDashedPaths] = useState<DashedPath[]>([]);

  const computeConnectors = useCallback(() => {
    const root = rootRef.current;
    if (!root) return;

    const rootRect = root.getBoundingClientRect();
    const scale = zoom || 1;
    const width = Math.ceil(rootRect.width / scale);
    const height = Math.ceil(rootRect.height / scale);

    setSvgSize({ w: Math.max(100, width), h: Math.max(100, height) });

    const paths: DashedPath[] = [];
    const rowIndexMap = new Map<string, number>();
    ipoRows.forEach((r, idx) => rowIndexMap.set(r.id, idx));

    const getRelRect = (el: HTMLDivElement) => {
      const r = el.getBoundingClientRect();
      return {
        left: (r.left - rootRect.left) / scale,
        right: (r.right - rootRect.left) / scale,
        top: (r.top - rootRect.top) / scale,
        bottom: (r.bottom - rootRect.top) / scale,
        cx: (r.left + r.width / 2 - rootRect.left) / scale,
        cy: (r.top + r.height / 2 - rootRect.top) / scale,
      };
    };

    const gutterRight = width - 18;

    for (let i = 0; i < ipoRows.length; i++) {
      const targetRow = ipoRows[i];
      const sources = targetRow.connectFrom ?? [];
      if (sources.length === 0) continue;

      const targetEl = inputRefs.current.get(targetRow.id);
      if (!targetEl) continue;
      const tRect = getRelRect(targetEl);

      // Compute shared horizontal corridor just above target row
      const corridorY = tRect.top - 16;

      for (let sIdx = 0; sIdx < sources.length; sIdx++) {
        const srcId = sources[sIdx];
        const srcEl = outputRefs.current.get(srcId);
        if (!srcEl) continue;
        const sRect = getRelRect(srcEl);

        const srcRowIdx = rowIndexMap.get(srcId) ?? 0;
        const gap = i - srcRowIdx;
        // Slight offset if jumping across multiple rows so lines never collide
        const railX = Math.min(gutterRight, sRect.right + 18 + (gap > 1 ? 8 : 0));

        const startX = sRect.right;
        const startY = sRect.cy;
        const endX = tRect.cx;
        const endY = tRect.top - 2;

        const d = `M ${startX} ${startY} L ${railX} ${startY} L ${railX} ${corridorY} L ${endX} ${corridorY} L ${endX} ${endY}`;
        paths.push({
          key: `${srcId}->${targetRow.id}`,
          d,
        });
      }
    }

    setDashedPaths(paths);
  }, [ipoRows, zoom]);

  useLayoutEffect(() => {
    computeConnectors();
    const timer = window.setTimeout(computeConnectors, 80);
    return () => window.clearTimeout(timer);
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

  const handleFit = () => {
    const container = scrollContainerRef.current;
    const root = rootRef.current;
    if (!container || !root) return;
    const cw = container.clientWidth - 48;
    const ch = container.clientHeight - 48;
    const rw = root.offsetWidth || 1160;
    const rh = root.offsetHeight || 640;
    const nextZoom = Math.min(1.15, Math.max(0.45, Math.min(cw / rw, ch / rh)));
    setZoom(Number(nextZoom.toFixed(2)));
  };

  useEffect(() => {
    const t = window.setTimeout(handleFit, 60);
    return () => window.clearTimeout(t);
  }, [ipoRows.length]);

  const radiusClass = isSharp ? 'rounded-none' : 'rounded-md';

  return (
    <div
      ref={scrollContainerRef}
      className="relative w-full h-full overflow-auto flex items-start justify-center p-6 transition-colors duration-200"
      style={{
        backgroundColor: theme.canvasBg,
        backgroundImage: `radial-gradient(${theme.dotColor} 1px, transparent 1px)`,
        backgroundSize: '20px 20px',
      }}
    >
      {/* Scaled exportable root containing BOTH HTML cards AND inline SVG dashed arrows */}
      <div
        style={{
          transform: `scale(${zoom})`,
          transformOrigin: 'top center',
        }}
        className="transition-transform duration-150"
      >
        <div
          id="ipo-export-root"
          ref={rootRef}
          className="relative w-[1140px] px-10 pt-8 pb-10 select-text"
          style={{
            backgroundColor: theme.canvasBg,
            color: palette.cardText,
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
                markerWidth="7"
                markerHeight="7"
                orient="auto"
              >
                <path d="M 1 1.5 L 9 5 L 1 8.5 z" fill={palette.dashedArrow} />
              </marker>
            </defs>

            {dashedPaths.map((p) => (
              <path
                key={p.key}
                d={p.d}
                fill="none"
                stroke={palette.dashedArrow}
                strokeWidth={1.65}
                strokeDasharray="6 4"
                strokeLinejoin="round"
                markerEnd="url(#ipo-dashed-arrow)"
              />
            ))}
          </svg>

          {/* Column Headers */}
          <div className="grid grid-cols-[240px_30px_1fr_30px_210px] items-center mb-3 relative z-20">
            <div className="flex justify-center">
              <div
                className={cn(
                  'w-[164px] py-2 text-center text-[13px] font-bold tracking-wider uppercase border-[1.5px]',
                  radiusClass
                )}
                style={{
                  backgroundColor: palette.headerBg,
                  borderColor: palette.headerBorder,
                  color: palette.headerText,
                }}
              >
                {ipoHeaders[0]}
              </div>
            </div>
            <div />
            <div className="flex justify-center">
              <div
                className={cn(
                  'w-[180px] py-2 text-center text-[13px] font-bold tracking-wider uppercase border-[1.5px]',
                  radiusClass
                )}
                style={{
                  backgroundColor: palette.processHeaderBg,
                  borderColor: palette.processHeaderBorder,
                  color: palette.processHeaderText,
                }}
              >
                {ipoHeaders[1]}
              </div>
            </div>
            <div />
            <div className="flex justify-center">
              <div
                className={cn(
                  'w-[164px] py-2 text-center text-[13px] font-bold tracking-wider uppercase border-[1.5px]',
                  radiusClass
                )}
                style={{
                  backgroundColor: palette.headerBg,
                  borderColor: palette.headerBorder,
                  color: palette.headerText,
                }}
              >
                {ipoHeaders[2]}
              </div>
            </div>
          </div>

          {/* Subtle header underline */}
          <div
            className="w-full h-px mb-6"
            style={{ backgroundColor: palette.divider }}
          />

          {/* Matrix Rows */}
          <div className="flex flex-col gap-9 relative z-20">
            {ipoRows.length === 0 ? (
              <div className="py-16 text-center text-sm opacity-60">
                Tambahkan blok <code className="font-mono">=== row_id</code> di editor sebelah kiri, atau gunakan <strong>AI Generate / Revise</strong> untuk membuat diagram IPO dari gambar.
              </div>
            ) : (
              ipoRows.map((row: IpoRow) => (
                <div
                  key={row.id}
                  className="grid grid-cols-[240px_30px_1fr_30px_210px] items-center"
                >
                  {/* Column 1: INPUT */}
                  <div
                    ref={(el) => {
                      if (el) inputRefs.current.set(row.id, el);
                      else inputRefs.current.delete(row.id);
                    }}
                    className={cn(
                      'border-[1.5px] px-4 py-3.5 text-center text-[12.5px] leading-relaxed whitespace-pre-line break-words',
                      radiusClass
                    )}
                    style={{
                      backgroundColor: palette.cardBg,
                      borderColor: palette.cardBorder,
                      color: palette.cardText,
                    }}
                  >
                    {renderRichText(row.input || '—')}
                  </div>

                  {/* Solid Arrow: INPUT -> PROSES */}
                  <div className="flex items-center justify-center px-0.5">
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
                        stroke={palette.solidArrow}
                        strokeWidth="1.6"
                      />
                      <polygon
                        points="19,2.5 28,7 19,11.5"
                        fill={palette.solidArrow}
                      />
                    </svg>
                  </div>

                  {/* Column 2: PROSES (Card with Header Bar + Multi-Line Body) */}
                  <div
                    className={cn(
                      'border-[1.5px] overflow-hidden',
                      radiusClass
                    )}
                    style={{
                      backgroundColor: palette.cardBg,
                      borderColor: palette.cardBorder,
                    }}
                  >
                    <div
                      className="px-4 py-2 text-center text-[13.5px] font-bold border-b-[1.5px] leading-snug"
                      style={{
                        backgroundColor: palette.processStripBg,
                        borderColor: palette.cardBorder,
                        borderLeft: `6px solid ${palette.processHeaderBg}`,
                        color: palette.cardText,
                      }}
                    >
                      {row.processTitle}
                    </div>
                    {row.processBody && (
                      <div
                        className="px-4 py-2.5 text-[12.5px] leading-relaxed whitespace-pre-line break-words"
                        style={{ color: palette.mutedText }}
                      >
                        {row.processBody.split('\n').map((line, i) => (
                          <div
                            key={i}
                            className={
                              row.processBody.split('\n').length === 1
                                ? 'text-center'
                                : 'text-left'
                            }
                          >
                            {renderRichText(line)}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Solid Arrow: PROSES -> OUTPUT */}
                  <div className="flex items-center justify-center px-0.5">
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
                        stroke={palette.solidArrow}
                        strokeWidth="1.6"
                      />
                      <polygon
                        points="19,2.5 28,7 19,11.5"
                        fill={palette.solidArrow}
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
                        'border-[1.5px] px-4 py-3 text-center text-[13px] font-bold leading-snug whitespace-pre-line break-words',
                        radiusClass
                      )}
                      style={{
                        backgroundColor: palette.ioBg,
                        borderColor: palette.cardBorder,
                        color: palette.cardText,
                      }}
                    >
                      {renderRichText(row.output || '—')}
                    </div>

                    {row.outputBadge && (
                      <div
                        className={cn(
                          'px-3 py-1.5 text-center text-[11.5px] font-semibold leading-tight',
                          radiusClass
                        )}
                        style={{
                          backgroundColor: palette.badgeBg,
                          color: palette.badgeText,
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

      {/* Floating Bottom-Left Zoom Controls */}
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

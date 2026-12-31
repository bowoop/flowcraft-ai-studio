'use client';

import React, { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Handle,
  NodeToolbar,
  Position,
  useUpdateNodeInternals,
  type NodeProps,
} from '@xyflow/react';
import {
  AlertTriangle,
  CircleDot,
  Database,
  Diamond,
  FileInput,
  Layers,
  Plus,
  Square,
  StopCircle,
  Trash2,
} from 'lucide-react';
import { useFlowStore } from '@/store/useFlowStore';
import { ACCENT_PALETTES, resolveNodeStyle, THEMES } from '@/lib/themes';
import type { FlowNode, NodeAccent, NodeShape } from '@/types/flow';
import { cn } from '@/lib/utils';

const SHAPE_OPTIONS: Array<{
  shape: NodeShape;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { shape: 'start', label: 'Start', icon: CircleDot },
  { shape: 'process', label: 'Process', icon: Square },
  { shape: 'decision', label: 'Decision', icon: Diamond },
  { shape: 'io', label: 'Input/Output', icon: FileInput },
  { shape: 'database', label: 'Database', icon: Database },
  { shape: 'subroutine', label: 'Subroutine', icon: Layers },
  { shape: 'end', label: 'End', icon: StopCircle },
];

interface SharedNodeShellProps {
  id: string;
  data: FlowNode['data'];
  selected: boolean;
  children: (ctx: {
    isEditing: boolean;
    draft: string;
    setDraft: (v: string) => void;
    commitEdit: () => void;
    cancelEdit: () => void;
    startEdit: () => void;
    style: ReturnType<typeof resolveNodeStyle>;
    theme: (typeof THEMES)[keyof typeof THEMES];
  }) => React.ReactNode;
}

function SharedNodeShell({ id, data, selected, children }: SharedNodeShellProps) {
  const themeId = useFlowStore((s) => s.theme);
  const direction = useFlowStore((s) => s.direction);
  const updateNodeLabel = useFlowStore((s) => s.updateNodeLabel);
  const updateNodeShape = useFlowStore((s) => s.updateNodeShape);
  const updateNodeAccent = useFlowStore((s) => s.updateNodeAccent);
  const addChildNode = useFlowStore((s) => s.addChildNode);
  const deleteNode = useFlowStore((s) => s.deleteNode);

  const theme = THEMES[themeId] ?? THEMES['canva-clean'];
  const style = resolveNodeStyle(themeId, data.shape, data.accent);

  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(data.label);

  useEffect(() => {
    if (!isEditing) {
      setDraft(data.label);
    }
  }, [data.label, isEditing]);

  const startEdit = () => {
    setDraft(data.label);
    setIsEditing(true);
  };

  const commitEdit = () => {
    setIsEditing(false);
    const cleaned = draft.trim();
    if (cleaned && cleaned !== data.label) {
      updateNodeLabel(id, cleaned);
    } else {
      setDraft(data.label);
    }
  };

  const cancelEdit = () => {
    setIsEditing(false);
    setDraft(data.label);
  };

  const targetPos = direction === 'RIGHT' ? Position.Left : Position.Top;
  const sourcePos = direction === 'RIGHT' ? Position.Right : Position.Bottom;

  return (
    <>
      <NodeToolbar
        isVisible={selected && !isEditing}
        position={Position.Top}
        offset={12}
        className="no-export"
      >
        <div
          className={cn(
            'flex items-center gap-1 rounded-xl border px-2 py-1.5 shadow-lg backdrop-blur-md',
            theme.isDark
              ? 'bg-slate-900/95 border-slate-700 text-slate-100'
              : 'bg-white/95 border-slate-200 text-slate-800'
          )}
        >
          {/* Shape Switcher */}
          <div className="flex items-center gap-0.5 pr-1.5 border-r border-slate-200/70 dark:border-slate-700">
            {SHAPE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = data.shape === opt.shape;
              return (
                <button
                  key={opt.shape}
                  type="button"
                  title={`Shape: ${opt.label}`}
                  onClick={() => updateNodeShape(id, opt.shape)}
                  className={cn(
                    'p-1.5 rounded-lg transition-colors cursor-pointer',
                    active
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : theme.isDark
                      ? 'hover:bg-slate-800 text-slate-300'
                      : 'hover:bg-slate-100 text-slate-600'
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              );
            })}
          </div>

          {/* Accent Color Picker */}
          <div className="flex items-center gap-1 px-1.5 border-r border-slate-200/70 dark:border-slate-700">
            {ACCENT_PALETTES.map((palette) => {
              const active = (data.accent ?? 'default') === palette.id;
              return (
                <button
                  key={palette.id}
                  type="button"
                  title={`Color: ${palette.label}`}
                  onClick={() => updateNodeAccent(id, palette.id as NodeAccent)}
                  className={cn(
                    'w-4 h-4 rounded-full transition-transform cursor-pointer flex items-center justify-center',
                    active ? 'ring-2 ring-offset-1 ring-indigo-500 scale-110' : 'hover:scale-110'
                  )}
                  style={{
                    backgroundColor:
                      palette.id === 'default' ? 'transparent' : palette.swatch,
                    border:
                      palette.id === 'default'
                        ? '1.5px dashed #94A3B8'
                        : '1px solid rgba(0,0,0,0.12)',
                  }}
                />
              );
            })}
          </div>

          {/* Add Child & Delete */}
          <div className="flex items-center gap-0.5 pl-0.5">
            <button
              type="button"
              title="Add child step"
              onClick={() => addChildNode(id, 'process')}
              className={cn(
                'flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer',
                theme.isDark
                  ? 'hover:bg-slate-800 text-emerald-400'
                  : 'hover:bg-emerald-50 text-emerald-700'
              )}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Child</span>
            </button>
            <button
              type="button"
              title="Delete node"
              onClick={() => deleteNode(id)}
              className={cn(
                'p-1.5 rounded-lg transition-colors cursor-pointer',
                theme.isDark
                  ? 'hover:bg-rose-950/70 text-rose-400'
                  : 'hover:bg-rose-50 text-rose-600'
              )}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </NodeToolbar>

      <div className="relative group">
        <Handle
          type="target"
          position={targetPos}
          className="!w-2 !h-2 !border-0 !bg-indigo-500/70 opacity-0 group-hover:opacity-100 transition-opacity"
        />

        {children({
          isEditing,
          draft,
          setDraft,
          commitEdit,
          cancelEdit,
          startEdit,
          style,
          theme,
        })}

        {data.hasWarning && (
          <div
            title={(data.warningMessages ?? []).join('\n')}
            className="no-export absolute -top-2 -right-2 z-20 flex items-center justify-center w-5 h-5 rounded-full bg-amber-500 text-white shadow-sm ring-2 ring-white"
          >
            <AlertTriangle className="w-3 h-3" />
          </div>
        )}

        <Handle
          type="source"
          position={sourcePos}
          className="!w-2 !h-2 !border-0 !bg-indigo-500/70 opacity-0 group-hover:opacity-100 transition-opacity"
        />
      </div>
    </>
  );
}

function InlineLabel({
  label,
  isEditing,
  draft,
  setDraft,
  commitEdit,
  cancelEdit,
  textColor,
  maxWidthClass = 'max-w-[200px]',
}: {
  label: string;
  isEditing: boolean;
  draft: string;
  setDraft: (v: string) => void;
  commitEdit: () => void;
  cancelEdit: () => void;
  textColor: string;
  maxWidthClass?: string;
}) {
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  if (isEditing) {
    return (
      <textarea
        ref={inputRef}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commitEdit}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            commitEdit();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            cancelEdit();
          }
        }}
        rows={Math.min(4, Math.max(1, Math.ceil(draft.length / 22)))}
        className={cn(
          'nodrag nopan w-full min-w-[110px] resize-none bg-transparent text-center text-[13px] font-medium leading-snug outline-none border-b border-current/40',
          maxWidthClass
        )}
        style={{ color: textColor }}
      />
    );
  }

  return (
    <div
      className={cn(
        'text-center text-[13px] font-medium leading-snug break-words whitespace-pre-wrap select-none',
        maxWidthClass
      )}
      style={{ color: textColor }}
    >
      {label}
    </div>
  );
}

/** 1. Start / End (Stadium / Pill) */
const StadiumNode = memo(function StadiumNode({
  id,
  data,
  selected,
}: NodeProps<FlowNode>) {
  return (
    <SharedNodeShell id={id} data={data} selected={selected}>
      {({ isEditing, draft, setDraft, commitEdit, cancelEdit, startEdit, style, theme }) => (
        <div
          onDoubleClick={startEdit}
          className="px-6 py-3 rounded-full min-w-[116px] max-w-[230px] flex items-center justify-center transition-shadow cursor-pointer"
          style={{
            backgroundColor: style.bg,
            border: `2px solid ${style.border}`,
            boxShadow: selected
              ? `0 0 0 3px ${theme.selectionRing}40, ${style.shadow}`
              : style.shadow,
          }}
        >
          <InlineLabel
            label={data.label}
            isEditing={isEditing}
            draft={draft}
            setDraft={setDraft}
            commitEdit={commitEdit}
            cancelEdit={cancelEdit}
            textColor={style.text}
            maxWidthClass="max-w-[180px]"
          />
        </div>
      )}
    </SharedNodeShell>
  );
});

/** 2. Process (Rounded Rectangle) */
const ProcessNode = memo(function ProcessNode({
  id,
  data,
  selected,
}: NodeProps<FlowNode>) {
  return (
    <SharedNodeShell id={id} data={data} selected={selected}>
      {({ isEditing, draft, setDraft, commitEdit, cancelEdit, startEdit, style, theme }) => (
        <div
          onDoubleClick={startEdit}
          className="px-5 py-3 rounded-xl min-w-[136px] max-w-[228px] flex items-center justify-center transition-shadow cursor-pointer"
          style={{
            backgroundColor: style.bg,
            border: `2px solid ${style.border}`,
            boxShadow: selected
              ? `0 0 0 3px ${theme.selectionRing}40, ${style.shadow}`
              : style.shadow,
          }}
        >
          <InlineLabel
            label={data.label}
            isEditing={isEditing}
            draft={draft}
            setDraft={setDraft}
            commitEdit={commitEdit}
            cancelEdit={cancelEdit}
            textColor={style.text}
            maxWidthClass="max-w-[192px]"
          />
        </div>
      )}
    </SharedNodeShell>
  );
});

/** 3. Subroutine (Double-Bordered Rectangle) */
const SubroutineNode = memo(function SubroutineNode({
  id,
  data,
  selected,
}: NodeProps<FlowNode>) {
  return (
    <SharedNodeShell id={id} data={data} selected={selected}>
      {({ isEditing, draft, setDraft, commitEdit, cancelEdit, startEdit, style, theme }) => (
        <div
          onDoubleClick={startEdit}
          className="relative px-7 py-3 rounded-lg min-w-[144px] max-w-[236px] flex items-center justify-center transition-shadow cursor-pointer"
          style={{
            backgroundColor: style.bg,
            border: `2px solid ${style.border}`,
            boxShadow: selected
              ? `0 0 0 3px ${theme.selectionRing}40, ${style.shadow}`
              : style.shadow,
          }}
        >
          {/* ISO Double vertical side bars */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 left-[9px] w-[2px]"
            style={{ backgroundColor: style.border }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 right-[9px] w-[2px]"
            style={{ backgroundColor: style.border }}
          />
          <InlineLabel
            label={data.label}
            isEditing={isEditing}
            draft={draft}
            setDraft={setDraft}
            commitEdit={commitEdit}
            cancelEdit={cancelEdit}
            textColor={style.text}
            maxWidthClass="max-w-[180px]"
          />
        </div>
      )}
    </SharedNodeShell>
  );
});

/** 4. Decision (True Auto-Fit Diamond with ResizeObserver math) */
const DecisionNode = memo(function DecisionNode({
  id,
  data,
  selected,
}: NodeProps<FlowNode>) {
  const textBoxRef = useRef<HTMLDivElement>(null);
  const updateNodeInternals = useUpdateNodeInternals();
  const [dims, setDims] = useState<{ w: number; h: number }>({ w: 164, h: 98 });

  useLayoutEffect(() => {
    const el = textBoxRef.current;
    if (!el) return;

    const measure = () => {
      const textW = Math.max(90, Math.ceil(el.offsetWidth));
      const textH = Math.max(20, Math.ceil(el.offsetHeight));
      // Inscribed diamond formula guaranteeing zero text collision with sloped sides
      const outerW = Math.ceil(textW + textH * 0.8 + 38);
      const outerH = Math.ceil(textH + textW * 0.45 + 28);
      setDims((prev) =>
        Math.abs(prev.w - outerW) > 1 || Math.abs(prev.h - outerH) > 1
          ? { w: outerW, h: outerH }
          : prev
      );
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [data.label]);

  useEffect(() => {
    updateNodeInternals(id);
  }, [id, dims.w, dims.h, updateNodeInternals]);

  return (
    <SharedNodeShell id={id} data={data} selected={selected}>
      {({ isEditing, draft, setDraft, commitEdit, cancelEdit, startEdit, style, theme }) => (
        <div
          onDoubleClick={startEdit}
          className="relative flex items-center justify-center cursor-pointer"
          style={{
            width: dims.w,
            height: dims.h,
            filter:
              style.shadow !== 'none'
                ? 'drop-shadow(0 4px 10px rgba(15, 23, 42, 0.08))'
                : undefined,
          }}
        >
          <svg
            className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            {selected && (
              <polygon
                points="50,1 99,50 50,99 1,50"
                fill="none"
                stroke={theme.selectionRing}
                strokeOpacity={0.32}
                strokeWidth={7}
                vectorEffect="non-scaling-stroke"
                strokeLinejoin="round"
              />
            )}
            <polygon
              points="50,1.5 98.5,50 50,98.5 1.5,50"
              fill={style.bg}
              stroke={style.border}
              strokeWidth={2}
              vectorEffect="non-scaling-stroke"
              strokeLinejoin="round"
            />
          </svg>

          <div
            ref={textBoxRef}
            className="relative z-10 min-w-[90px] max-w-[180px] px-1 flex items-center justify-center"
          >
            <InlineLabel
              label={data.label}
              isEditing={isEditing}
              draft={draft}
              setDraft={setDraft}
              commitEdit={commitEdit}
              cancelEdit={cancelEdit}
              textColor={style.text}
              maxWidthClass="max-w-[176px]"
            />
          </div>
        </div>
      )}
    </SharedNodeShell>
  );
});

/** 5. I/O (True Auto-Fit Parallelogram with crisp 14px slant) */
const IoNode = memo(function IoNode({ id, data, selected }: NodeProps<FlowNode>) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 168, h: 52 });

  useLayoutEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const measure = () => {
      const w = Math.max(120, Math.ceil(el.offsetWidth));
      const h = Math.max(46, Math.ceil(el.offsetHeight));
      setSize((prev) =>
        prev.w !== w || prev.h !== h ? { w, h } : prev
      );
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [data.label]);

  const slant = 14;
  const pts = `${slant},1.5 ${size.w - 1.5},1.5 ${size.w - slant},${size.h - 1.5} 1.5,${size.h - 1.5}`;

  return (
    <SharedNodeShell id={id} data={data} selected={selected}>
      {({ isEditing, draft, setDraft, commitEdit, cancelEdit, startEdit, style, theme }) => (
        <div
          ref={wrapperRef}
          onDoubleClick={startEdit}
          className="relative px-7 py-3 min-w-[144px] max-w-[244px] flex items-center justify-center cursor-pointer"
          style={{
            filter:
              style.shadow !== 'none'
                ? 'drop-shadow(0 4px 10px rgba(15, 23, 42, 0.08))'
                : undefined,
          }}
        >
          <svg
            className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
            viewBox={`0 0 ${size.w} ${size.h}`}
          >
            {selected && (
              <polygon
                points={pts}
                fill="none"
                stroke={theme.selectionRing}
                strokeOpacity={0.32}
                strokeWidth={7}
                strokeLinejoin="round"
              />
            )}
            <polygon
              points={pts}
              fill={style.bg}
              stroke={style.border}
              strokeWidth={2}
              strokeLinejoin="round"
            />
          </svg>
          <div className="relative z-10">
            <InlineLabel
              label={data.label}
              isEditing={isEditing}
              draft={draft}
              setDraft={setDraft}
              commitEdit={commitEdit}
              cancelEdit={cancelEdit}
              textColor={style.text}
              maxWidthClass="max-w-[186px]"
            />
          </div>
        </div>
      )}
    </SharedNodeShell>
  );
});

/** 6. Database (True Auto-Fit Cylinder) */
const DatabaseNode = memo(function DatabaseNode({
  id,
  data,
  selected,
}: NodeProps<FlowNode>) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 164, h: 68 });

  useLayoutEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const measure = () => {
      const w = Math.max(132, Math.ceil(el.offsetWidth));
      const h = Math.max(62, Math.ceil(el.offsetHeight));
      setSize((prev) => (prev.w !== w || prev.h !== h ? { w, h } : prev));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [data.label]);

  const ry = 9;
  const rx = (size.w - 3) / 2;
  const cx = size.w / 2;
  const topY = ry + 1.5;
  const bottomY = size.h - ry - 1.5;

  const bodyPath = `M 1.5 ${topY} L 1.5 ${bottomY} A ${rx} ${ry} 0 0 0 ${size.w - 1.5} ${bottomY} L ${size.w - 1.5} ${topY} Z`;

  return (
    <SharedNodeShell id={id} data={data} selected={selected}>
      {({ isEditing, draft, setDraft, commitEdit, cancelEdit, startEdit, style, theme }) => (
        <div
          ref={wrapperRef}
          onDoubleClick={startEdit}
          className="relative pt-7 pb-4 px-5 min-w-[144px] max-w-[232px] flex items-center justify-center cursor-pointer"
          style={{
            filter:
              style.shadow !== 'none'
                ? 'drop-shadow(0 4px 10px rgba(15, 23, 42, 0.08))'
                : undefined,
          }}
        >
          <svg
            className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
            viewBox={`0 0 ${size.w} ${size.h}`}
          >
            {selected && (
              <path
                d={`M 1.5 ${topY} A ${rx} ${ry} 0 0 1 ${size.w - 1.5} ${topY} L ${size.w - 1.5} ${bottomY} A ${rx} ${ry} 0 0 1 1.5 ${bottomY} Z`}
                fill="none"
                stroke={theme.selectionRing}
                strokeOpacity={0.32}
                strokeWidth={7}
              />
            )}
            <path
              d={bodyPath}
              fill={style.bg}
              stroke={style.border}
              strokeWidth={2}
              strokeLinejoin="round"
            />
            <ellipse
              cx={cx}
              cy={topY}
              rx={rx}
              ry={ry}
              fill={style.bg}
              stroke={style.border}
              strokeWidth={2}
            />
          </svg>
          <div className="relative z-10">
            <InlineLabel
              label={data.label}
              isEditing={isEditing}
              draft={draft}
              setDraft={setDraft}
              commitEdit={commitEdit}
              cancelEdit={cancelEdit}
              textColor={style.text}
              maxWidthClass="max-w-[186px]"
            />
          </div>
        </div>
      )}
    </SharedNodeShell>
  );
});

export const nodeTypes = {
  start: StadiumNode,
  end: StadiumNode,
  process: ProcessNode,
  decision: DecisionNode,
  io: IoNode,
  database: DatabaseNode,
  subroutine: SubroutineNode,
};

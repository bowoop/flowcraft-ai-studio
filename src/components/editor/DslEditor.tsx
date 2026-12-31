'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import {
  HighlightStyle,
  StreamLanguage,
  syntaxHighlighting,
} from '@codemirror/language';
import { EditorView } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import {
  AlertCircle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Check,
  Sparkles,
} from 'lucide-react';
import { useFlowStore } from '@/store/useFlowStore';
import { THEMES } from '@/lib/themes';
import { cn } from '@/lib/utils';

const miniDslLanguage = StreamLanguage.define({
  token(stream) {
    if (stream.sol()) {
      stream.eatSpace();
    }
    if (stream.match(/^\/\/.*/)) {
      return 'comment';
    }
    if (stream.match(/^@(mode|headers)\b/i)) {
      return 'meta';
    }
    if (stream.match(/^===\s*[A-Za-z0-9_-]*/)) {
      return 'variableName';
    }
    if (stream.match(/^(INPUT|PROSES|PROCESS|OUTPUT|BADGE|FROM):/i)) {
      return 'keyword';
    }
    if (stream.match(/^\|\|/)) {
      return 'operator';
    }
    if (stream.match(/^->/)) {
      return 'operator';
    }
    if (stream.match(/^-\s+[^->]+(?=->)/)) {
      return 'string';
    }
    if (stream.match(/^\[(start|end|io|db|database|sub|subroutine)\]/i)) {
      return 'keyword';
    }
    if (stream.match(/^\?/)) {
      return 'keyword';
    }
    if (stream.match(/^#[A-Za-z0-9_-]+/)) {
      return 'variableName';
    }
    if (stream.match(/^@(indigo|emerald|amber|rose|sky|violet)\b/i)) {
      return 'meta';
    }
    if (stream.match(/^\([^)]+\)/)) {
      return 'string';
    }
    stream.next();
    return null;
  },
});

const lightHighlight = HighlightStyle.define([
  { tag: tags.keyword, color: '#4F46E5', fontWeight: '600' },
  { tag: tags.operator, color: '#EA580C', fontWeight: '700' },
  { tag: tags.variableName, color: '#0284C7', fontWeight: '600' },
  { tag: tags.string, color: '#059669', fontWeight: '500' },
  { tag: tags.meta, color: '#9333EA', fontWeight: '600' },
  { tag: tags.comment, color: '#94A3B8', fontStyle: 'italic' },
]);

const darkHighlight = HighlightStyle.define([
  { tag: tags.keyword, color: '#818CF8', fontWeight: '600' },
  { tag: tags.operator, color: '#FB923C', fontWeight: '700' },
  { tag: tags.variableName, color: '#38BDF8', fontWeight: '600' },
  { tag: tags.string, color: '#34D399', fontWeight: '500' },
  { tag: tags.meta, color: '#C084FC', fontWeight: '600' },
  { tag: tags.comment, color: '#64748B', fontStyle: 'italic' },
]);

const CHEATSHEET_ITEMS = [
  { syntax: '[start] Label', desc: 'Start pill', insert: '\n[start] Mulai' },
  { syntax: '[end] Label', desc: 'End pill', insert: '\n[end] Selesai' },
  { syntax: '[io] Label', desc: 'Input/Output', insert: '\n[io] Input Data' },
  { syntax: '[db] Label', desc: 'Database', insert: '\n[db] Simpan Database' },
  { syntax: '[sub] Label', desc: 'Subroutine', insert: '\n[sub] Proses Modul' },
  {
    syntax: '? Pertanyaan',
    desc: 'Decision + cabang',
    insert: '\n? Kondisi Valid?\n  - Ya -> Lanjut Proses\n  - Tidak -> Tampilkan Error',
  },
  {
    syntax: '|| Tugas Paralel',
    desc: 'Sejajar (fan-out/in)',
    insert: '\n|| Tugas Paralel 1\n|| Tugas Paralel 2',
  },
  { syntax: '-> #id (Label)', desc: 'Loop / Skip ke #id', insert: '\n-> #start (Ulangi)' },
];

const IPO_CHEATSHEET_ITEMS = [
  {
    syntax: '=== row_id',
    desc: 'Blok tahap baru',
    insert: '\n\n=== row_baru\nINPUT:\n  Bahan / Sampel\nPROSES: Judul Tahap\n  Langkah & kondisi proses\nOUTPUT: Hasil Tahap',
  },
  {
    syntax: 'FROM: id1, id2',
    desc: 'Panah putus-putus',
    insert: '\nFROM: row_1, row_2',
  },
  {
    syntax: 'BADGE: teks',
    desc: 'Badge tujuan (navy)',
    insert: '\nBADGE: Memenuhi Tujuan 1',
  },
  {
    syntax: '**tebal** / *miring*',
    desc: 'Format teks kaya',
    insert: ' **Penting** *istilah*',
  },
];

export function DslEditor() {
  const mode = useFlowStore((s) => s.mode);
  const dslText = useFlowStore((s) => s.dslText);
  const parseErrors = useFlowStore((s) => s.parseErrors);
  const themeId = useFlowStore((s) => s.theme);
  const nodeCount = useFlowStore((s) => s.nodes.length);
  const edgeCount = useFlowStore((s) => s.edges.length);
  const ipoRowCount = useFlowStore((s) => s.ipoRows.length);
  const setDslText = useFlowStore((s) => s.setDslText);

  const isDark = THEMES[themeId]?.isDark ?? false;

  const [localValue, setLocalValue] = useState(dslText);
  const [cheatsheetOpen, setCheatsheetOpen] = useState(true);
  const [copied, setCopied] = useState(false);

  const debounceRef = useRef<number | null>(null);
  const isInternalChangeRef = useRef(false);

  // Sync external updates (Canvas two-way sync, Undo/Redo, AI Generate, Diagram switch)
  useEffect(() => {
    if (dslText !== localValue && !isInternalChangeRef.current) {
      setLocalValue(dslText);
    }
    isInternalChangeRef.current = false;
  }, [dslText, localValue]);

  const handleEditorChange = (val: string) => {
    setLocalValue(val);
    if (debounceRef.current) {
      window.clearTimeout(debounceRef.current);
    }
    debounceRef.current = window.setTimeout(() => {
      isInternalChangeRef.current = true;
      setDslText(val, true);
    }, 150);
  };

  useEffect(() => {
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, []);

  const extensions = useMemo(
    () => [
      miniDslLanguage,
      syntaxHighlighting(isDark ? darkHighlight : lightHighlight),
      EditorView.lineWrapping,
      EditorView.theme({
        '&': {
          fontSize: '13px',
          fontFamily: 'var(--font-jetbrains-mono), ui-monospace, monospace',
          backgroundColor: 'transparent',
          height: '100%',
        },
        '.cm-scroller': {
          overflow: 'auto',
          lineHeight: '1.65',
          paddingTop: '10px',
          paddingBottom: '24px',
        },
        '.cm-gutters': {
          backgroundColor: 'transparent',
          borderRight: isDark ? '1px solid #1E293B' : '1px solid #E2E8F0',
          color: isDark ? '#475569' : '#94A3B8',
          paddingRight: '6px',
        },
        '.cm-activeLine': {
          backgroundColor: isDark ? 'rgba(51, 65, 85, 0.35)' : 'rgba(99, 102, 241, 0.05)',
        },
        '.cm-activeLineGutter': {
          backgroundColor: 'transparent',
          color: isDark ? '#E2E8F0' : '#4F46E5',
          fontWeight: '600',
        },
        '.cm-cursor': {
          borderLeftColor: isDark ? '#38BDF8' : '#4F46E5',
        },
        '&.cm-focused': {
          outline: 'none',
        },
      }),
    ],
    [isDark]
  );

  const handleInsertSnippet = (snippet: string) => {
    const next = `${localValue.trimEnd()}${snippet}`;
    setLocalValue(next);
    setDslText(next, true);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(localValue);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard denial
    }
  };

  return (
    <div
      className={cn(
        'flex flex-col h-full w-full border-r transition-colors',
        isDark
          ? 'bg-slate-950 border-slate-800 text-slate-100'
          : 'bg-white border-slate-200 text-slate-900'
      )}
    >
      {/* Editor Header */}
      <div
        className={cn(
          'flex items-center justify-between px-3.5 py-2 border-b text-xs shrink-0',
          isDark ? 'border-slate-800 bg-slate-900/60' : 'border-slate-200/80 bg-slate-50/70'
        )}
      >
        <div className="flex items-center gap-2 font-medium">
          <Code2 className="w-3.5 h-3.5 text-indigo-500" />
          <span>{mode === 'ipo' ? 'IPO Matrix Outliner' : 'Mini-DSL Outliner'}</span>
          <span
            className={cn(
              'px-1.5 py-0.5 rounded-md text-[10px] font-mono',
              isDark ? 'bg-slate-800 text-slate-400' : 'bg-slate-200/70 text-slate-600'
            )}
          >
            {mode === 'ipo'
              ? `${ipoRowCount} rows`
              : `${nodeCount} nodes · ${edgeCount} edges`}
          </span>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          title="Copy Mini-DSL"
          className={cn(
            'flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer',
            isDark
              ? 'hover:bg-slate-800 text-slate-300'
              : 'hover:bg-slate-200/70 text-slate-600'
          )}
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-emerald-500" />
              <span className="text-emerald-500">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      {/* CodeMirror Editor */}
      <div className="flex-1 min-h-0 overflow-hidden">
        <CodeMirror
          value={localValue}
          height="100%"
          className="h-full"
          theme={isDark ? 'dark' : 'light'}
          extensions={extensions}
          onChange={handleEditorChange}
          basicSetup={{
            lineNumbers: true,
            highlightActiveLineGutter: true,
            highlightActiveLine: true,
            foldGutter: false,
            dropCursor: true,
            allowMultipleSelections: false,
            indentOnInput: true,
            tabSize: 2,
          }}
        />
      </div>

      {/* Non-fatal Parse Diagnostics Banner */}
      {parseErrors.length > 0 && (
        <div
          className={cn(
            'px-3 py-2 border-t max-h-24 overflow-y-auto shrink-0 space-y-1',
            isDark
              ? 'bg-amber-950/35 border-amber-900/60 text-amber-200'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          )}
        >
          {parseErrors.slice(0, 4).map((err, idx) => (
            <div key={idx} className="flex items-start gap-1.5 text-[11px] leading-snug">
              <AlertCircle
                className={cn(
                  'w-3.5 h-3.5 shrink-0 mt-0.5',
                  err.severity === 'error' ? 'text-rose-500' : 'text-amber-500'
                )}
              />
              <span>
                <strong className="font-mono">L{err.line}:</strong> {err.message}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Collapsible Quick Syntax Cheatsheet */}
      <div
        className={cn(
          'border-t shrink-0',
          isDark ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-slate-50/80'
        )}
      >
        <button
          type="button"
          onClick={() => setCheatsheetOpen((v) => !v)}
          className={cn(
            'w-full flex items-center justify-between px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors',
            isDark ? 'hover:bg-slate-800/70 text-slate-300' : 'hover:bg-slate-100 text-slate-700'
          )}
        >
          <span className="flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-indigo-500" />
            Quick Syntax Cheatsheet
            <span className="text-[10px] font-normal opacity-65">(click to insert)</span>
          </span>
          {cheatsheetOpen ? (
            <ChevronDown className="w-3.5 h-3.5 opacity-60" />
          ) : (
            <ChevronUp className="w-3.5 h-3.5 opacity-60" />
          )}
        </button>

        {cheatsheetOpen && (
          <div className="px-3 pb-3 grid grid-cols-2 gap-1.5 max-h-60 overflow-y-auto">
            {(mode === 'ipo' ? IPO_CHEATSHEET_ITEMS : CHEATSHEET_ITEMS).map((item) => (
              <button
                key={item.syntax}
                type="button"
                onClick={() => handleInsertSnippet(item.insert)}
                className={cn(
                  'group flex flex-col items-start text-left rounded-lg border px-2 py-1.5 transition-all cursor-pointer',
                  isDark
                    ? 'border-slate-800 bg-slate-950/70 hover:border-indigo-500/60 hover:bg-slate-900'
                    : 'border-slate-200/90 bg-white hover:border-indigo-400 hover:bg-indigo-50/30'
                )}
              >
                <code className="text-[11px] font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                  {item.syntax}
                </code>
                <span className="text-[10px] opacity-70 leading-tight mt-0.5 flex items-center gap-1">
                  {item.desc}
                  <Sparkles className="w-2.5 h-2.5 opacity-0 group-hover:opacity-100 text-indigo-500 transition-opacity" />
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

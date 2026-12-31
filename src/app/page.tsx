'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Code2, PanelLeftClose, PanelLeftOpen, Workflow } from 'lucide-react';
import { useFlowStore } from '@/store/useFlowStore';
import { THEMES } from '@/lib/themes';
import { decodeShareHash } from '@/engine/export';
import { TopBar } from '@/components/TopBar';
import { DslEditor } from '@/components/editor/DslEditor';
import { FlowCanvas } from '@/components/canvas/FlowCanvas';
import { IpoCanvas } from '@/components/canvas/IpoCanvas';
import { AiModal } from '@/components/ai/AiModal';
import { PasscodeDialog } from '@/components/ai/PasscodeDialog';
import { cn } from '@/lib/utils';

export default function FlowCraftStudioPage() {
  const mode = useFlowStore((s) => s.mode);
  const themeId = useFlowStore((s) => s.theme);
  const hydrateFromStorage = useFlowStore((s) => s.hydrateFromStorage);
  const importState = useFlowStore((s) => s.importState);
  const undo = useFlowStore((s) => s.undo);
  const redo = useFlowStore((s) => s.redo);

  const isDark = THEMES[themeId]?.isDark ?? false;

  const [aiOpen, setAiOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [editorWidthPct, setEditorWidthPct] = useState(34);
  const [editorCollapsed, setEditorCollapsed] = useState(false);
  const [mobilePane, setMobilePane] = useState<'canvas' | 'editor'>('canvas');

  const containerRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2800);
  }, []);

  // Hydrate localStorage diagrams, then apply #data= share link if present
  useEffect(() => {
    hydrateFromStorage();

    if (typeof window !== 'undefined' && window.location.hash) {
      const shared = decodeShareHash(window.location.hash);
      if (shared) {
        importState(shared);
        showToast(`Loaded shared diagram "${shared.title}"`);
      }
    }
  }, [hydrateFromStorage, importState, showToast]);

  // Global Undo/Redo keyboard shortcuts (outside text inputs / CodeMirror)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable ||
          Boolean(target.closest('.cm-editor')));

      if (inEditable) return;

      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;

      if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (
        e.key.toLowerCase() === 'y' ||
        (e.key.toLowerCase() === 'z' && e.shiftKey)
      ) {
        e.preventDefault();
        redo();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undo, redo]);

  // Split-screen drag resizing
  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!draggingRef.current || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const rawPct = ((e.clientX - rect.left) / rect.width) * 100;
      const clamped = Math.min(58, Math.max(22, rawPct));
      setEditorWidthPct(clamped);
    };

    const onMouseUp = () => {
      if (draggingRef.current) {
        draggingRef.current = false;
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      }
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, []);

  const startResize = () => {
    draggingRef.current = true;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  };

  return (
    <div
      className={cn(
        'flex flex-col h-screen w-screen overflow-hidden',
        isDark ? 'dark bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
      )}
    >
      <TopBar
        onOpenAi={() => setAiOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onToast={showToast}
      />

      {/* Mobile Pane Switcher */}
      <div
        className={cn(
          'flex md:hidden items-center gap-1 p-1.5 border-b shrink-0',
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        )}
      >
        <button
          type="button"
          onClick={() => setMobilePane('editor')}
          className={cn(
            'flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer',
            mobilePane === 'editor'
              ? 'bg-indigo-600 text-white'
              : isDark
              ? 'text-slate-300'
              : 'text-slate-600'
          )}
        >
          <Code2 className="w-3.5 h-3.5" />
          Mini-DSL Editor
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('canvas')}
          className={cn(
            'flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer',
            mobilePane === 'canvas'
              ? 'bg-indigo-600 text-white'
              : isDark
              ? 'text-slate-300'
              : 'text-slate-600'
          )}
        >
          <Workflow className="w-3.5 h-3.5" />
          Flow Canvas
        </button>
      </div>

      {/* Main Resizable Split Workspace */}
      <main
        ref={containerRef}
        className="relative flex-1 flex min-h-0 overflow-hidden"
      >
        {/* Left Pane: Mini-DSL Outliner */}
        {!editorCollapsed && (
          <section
            style={{ width: `${editorWidthPct}%` }}
            className={cn(
              'h-full min-w-[260px] shrink-0 hidden md:block',
              mobilePane === 'editor' && '!block !w-full md:!w-auto'
            )}
          >
            <DslEditor />
          </section>
        )}

        {/* Mobile-only editor when collapsed on desktop doesn't affect mobile */}
        {editorCollapsed && mobilePane === 'editor' && (
          <section className="h-full w-full md:hidden">
            <DslEditor />
          </section>
        )}

        {/* Draggable Split Divider (Desktop) */}
        {!editorCollapsed && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize editor panel"
            onMouseDown={startResize}
            className={cn(
              'hidden md:flex w-1.5 shrink-0 cursor-col-resize items-center justify-center transition-colors group relative z-20',
              isDark
                ? 'bg-slate-900 hover:bg-indigo-500/40'
                : 'bg-slate-200/70 hover:bg-indigo-500/30'
            )}
          >
            <div className="w-0.5 h-10 rounded-full bg-slate-400/50 group-hover:bg-indigo-500 transition-colors" />
          </div>
        )}

        {/* Right Pane: Interactive Flow Canvas */}
        <section
          className={cn(
            'relative flex-1 h-full min-w-0',
            mobilePane === 'editor' ? 'hidden md:block' : 'block'
          )}
        >
          {/* Toggle Editor Collapse Button */}
          <button
            type="button"
            onClick={() => setEditorCollapsed((v) => !v)}
            title={editorCollapsed ? 'Show Mini-DSL Editor' : 'Collapse Editor for Full Canvas'}
            className={cn(
              'hidden md:flex no-export absolute top-3 right-3 z-20 items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-medium shadow-xs backdrop-blur-sm transition-colors cursor-pointer',
              isDark
                ? 'bg-slate-900/85 border-slate-700 hover:bg-slate-800 text-slate-300'
                : 'bg-white/85 border-slate-200 hover:bg-slate-100 text-slate-600'
            )}
          >
            {editorCollapsed ? (
              <>
                <PanelLeftOpen className="w-3.5 h-3.5" />
                <span>Show DSL</span>
              </>
            ) : (
              <PanelLeftClose className="w-3.5 h-3.5" />
            )}
          </button>

          {mode === 'ipo' ? <IpoCanvas /> : <FlowCanvas />}
        </section>
      </main>

      {/* Modals */}
      <AiModal
        open={aiOpen}
        onOpenChange={setAiOpen}
        onOpenSettings={() => setSettingsOpen(true)}
        isDark={isDark}
        onToast={showToast}
      />

      <PasscodeDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        isDark={isDark}
        onSaved={() => showToast('AI access settings saved')}
      />

      {/* Floating Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-xs font-medium shadow-xl animate-in fade-in slide-in-from-bottom-2 duration-150">
          {toast}
        </div>
      )}
    </div>
  );
}

'use client';

import React, { useRef, useState } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import * as Popover from '@radix-ui/react-popover';
import * as Switch from '@radix-ui/react-switch';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  FileCode2,
  FileImage,
  FileJson,
  FileText,
  FolderOpen,
  Palette,
  Plus,
  Redo2,
  Settings,
  Share2,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  Workflow,
} from 'lucide-react';
import { useFlowStore } from '@/store/useFlowStore';
import { THEMES } from '@/lib/themes';
import {
  encodeShareUrl,
  exportJsonFile,
  exportPdf,
  exportPng,
  exportSvg,
} from '@/engine/export';
import type { ThemeId } from '@/types/flow';
import { cn } from '@/lib/utils';

interface TopBarProps {
  onOpenAi: () => void;
  onOpenSettings: () => void;
  onToast: (message: string) => void;
}

export function TopBar({ onOpenAi, onOpenSettings, onToast }: TopBarProps) {
  const diagrams = useFlowStore((s) => s.diagrams);
  const activeDiagramId = useFlowStore((s) => s.activeDiagramId);
  const mode = useFlowStore((s) => s.mode);
  const title = useFlowStore((s) => s.title);
  const dslText = useFlowStore((s) => s.dslText);
  const nodes = useFlowStore((s) => s.nodes);
  const direction = useFlowStore((s) => s.direction);
  const themeId = useFlowStore((s) => s.theme);
  const auditWarnings = useFlowStore((s) => s.auditWarnings);
  const pastLen = useFlowStore((s) => s.past.length);
  const futureLen = useFlowStore((s) => s.future.length);

  const setMode = useFlowStore((s) => s.setMode);
  const setTitle = useFlowStore((s) => s.setTitle);
  const setDirection = useFlowStore((s) => s.setDirection);
  const setTheme = useFlowStore((s) => s.setTheme);
  const createNewDiagram = useFlowStore((s) => s.createNewDiagram);
  const selectDiagram = useFlowStore((s) => s.selectDiagram);
  const duplicateDiagram = useFlowStore((s) => s.duplicateDiagram);
  const deleteDiagram = useFlowStore((s) => s.deleteDiagram);
  const importState = useFlowStore((s) => s.importState);
  const undo = useFlowStore((s) => s.undo);
  const redo = useFlowStore((s) => s.redo);

  const theme = THEMES[themeId] ?? THEMES['canva-clean'];
  const effectiveIpoThemeId: ThemeId =
    themeId === 'academic-mono' ? 'academic-mono' : 'corporate-slate';
  const displayedTheme = mode === 'ipo' ? THEMES[effectiveIpoThemeId] : theme;
  const availableThemes: ThemeId[] =
    mode === 'ipo'
      ? ['corporate-slate', 'academic-mono']
      : (Object.keys(THEMES) as ThemeId[]);
  const isDark = mode === 'ipo' ? false : theme.isDark;

  const [transparentBg, setTransparentBg] = useState(false);
  const [exporting, setExporting] = useState(false);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  const handleShare = async () => {
    try {
      const url = encodeShareUrl({
        title,
        dslText,
        theme: themeId,
        direction,
        mode,
      });
      window.history.replaceState(null, '', url);
      await navigator.clipboard.writeText(url);
      onToast('Shareable link copied to clipboard!');
    } catch {
      onToast('Link updated in address bar.');
    }
  };

  const handleExportPng = async (pixelRatio: 2 | 3) => {
    setExporting(true);
    try {
      await exportPng({
        nodes,
        title,
        themeId,
        pixelRatio,
        transparent: transparentBg,
        mode,
      });
      onToast(`Exported PNG (${pixelRatio}x${transparentBg ? ', transparent' : ''})`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'PNG export failed.');
    } finally {
      setExporting(false);
    }
  };

  const handleExportSvg = async () => {
    setExporting(true);
    try {
      await exportSvg({
        nodes,
        title,
        themeId,
        transparent: transparentBg,
        mode,
      });
      onToast('Exported vector SVG');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'SVG export failed.');
    } finally {
      setExporting(false);
    }
  };

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      await exportPdf({ nodes, title, themeId, mode });
      onToast('Exported A4 PDF');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'PDF export failed.');
    } finally {
      setExporting(false);
    }
  };

  const handleCopyDsl = async () => {
    try {
      await navigator.clipboard.writeText(dslText);
      onToast('Mini-DSL copied to clipboard');
    } catch {
      onToast('Could not access clipboard');
    }
  };

  const handleExportJson = () => {
    exportJsonFile({ title, dslText, theme: themeId, direction, mode });
    onToast('Downloaded FlowCraft JSON');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (typeof parsed.dslText !== 'string') {
          onToast('Invalid FlowCraft JSON file.');
          return;
        }
        importState({
          title: parsed.title || file.name.replace(/\.json$/i, ''),
          dslText: parsed.dslText,
          theme: parsed.theme in THEMES ? parsed.theme : undefined,
          direction: parsed.direction === 'RIGHT' ? 'RIGHT' : 'DOWN',
          mode: parsed.mode === 'ipo' ? 'ipo' : undefined,
        });
        onToast('Imported diagram from JSON');
      } catch {
        onToast('Failed to parse JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const menuContentClass = cn(
    'z-50 min-w-[220px] rounded-xl border p-1.5 shadow-xl backdrop-blur-md animate-in fade-in zoom-in-95 duration-100',
    isDark
      ? 'bg-slate-900/95 border-slate-700 text-slate-100'
      : 'bg-white/95 border-slate-200 text-slate-800'
  );

  const menuItemClass = cn(
    'flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium outline-none cursor-pointer transition-colors',
    isDark ? 'hover:bg-slate-800 focus:bg-slate-800' : 'hover:bg-slate-100 focus:bg-slate-100'
  );

  return (
    <header
      className={cn(
        'h-14 shrink-0 border-b px-3 flex items-center justify-between gap-2 select-none transition-colors z-30',
        isDark
          ? 'bg-slate-950 border-slate-800 text-slate-100'
          : 'bg-white border-slate-200 text-slate-900'
      )}
    >
      {/* Left: Brand, Title, My Diagrams */}
      <div className="flex items-center gap-2 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm shadow-indigo-600/30">
            <Workflow className="w-4 h-4" />
          </div>
          <span className="hidden xl:inline text-sm font-bold tracking-tight">
            FlowCraft
          </span>
        </div>

        <span className="opacity-25 hidden sm:inline">/</span>

        {/* Editable Title */}
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          aria-label="Diagram title"
          className={cn(
            'min-w-[110px] max-w-[210px] sm:max-w-[250px] truncate rounded-lg px-2 py-1 text-sm font-semibold bg-transparent border border-transparent transition-colors outline-none',
            isDark
              ? 'hover:border-slate-700 focus:border-indigo-500 focus:bg-slate-900'
              : 'hover:border-slate-200 focus:border-indigo-500 focus:bg-slate-50'
          )}
        />

        {/* My Diagrams Manager Dropdown */}
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              className={cn(
                'flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer shrink-0',
                isDark
                  ? 'border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-200'
                  : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
              )}
            >
              <FolderOpen className="w-3.5 h-3.5 text-indigo-500" />
              <span className="hidden md:inline">My Diagrams</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 font-semibold">
                {diagrams.length}
              </span>
              <ChevronDown className="w-3 h-3 opacity-60" />
            </button>
          </DropdownMenu.Trigger>

          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="start"
              sideOffset={6}
              className={cn(menuContentClass, 'w-72')}
            >
              <div className="flex items-center justify-between px-2 py-1.5 mb-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider opacity-60">
                  Saved Locally
                </span>
                <button
                  type="button"
                  onClick={() => {
                    createNewDiagram();
                    onToast('Created new flowchart');
                  }}
                  className="flex items-center gap-1 text-xs font-semibold text-indigo-500 hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New
                </button>
              </div>

              <div className="max-h-64 overflow-y-auto space-y-0.5">
                {diagrams.map((d) => {
                  const active = d.id === activeDiagramId;
                  return (
                    <div
                      key={d.id}
                      className={cn(
                        'group flex items-center justify-between gap-1 rounded-lg px-2 py-1.5 text-xs transition-colors',
                        active
                          ? 'bg-indigo-600/15 text-indigo-600 dark:text-indigo-300 font-semibold'
                          : isDark
                          ? 'hover:bg-slate-800'
                          : 'hover:bg-slate-100'
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => selectDiagram(d.id)}
                        className="flex-1 text-left truncate cursor-pointer"
                      >
                        {d.title}
                      </button>

                      <div className="flex items-center gap-0.5 opacity-60 group-hover:opacity-100">
                        <button
                          type="button"
                          title="Duplicate"
                          onClick={(e) => {
                            e.stopPropagation();
                            duplicateDiagram(d.id);
                            onToast('Duplicated diagram');
                          }}
                          className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                        {diagrams.length > 1 && (
                          <button
                            type="button"
                            title="Delete"
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteDiagram(d.id);
                              onToast('Deleted diagram');
                            }}
                            className="p-1 rounded text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>

      {/* Right: Mode Switch, Primary AI CTA, Direction, Theme, Audit, Undo/Redo, Share, Export, Settings */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* ISO / IPO Mode Segmented Toggle */}
        <div
          className={cn(
            'hidden sm:flex items-center rounded-lg border p-0.5 text-[11px] font-semibold',
            isDark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-slate-100'
          )}
          title="Switch between ISO Flowchart and 3-column IPO Matrix mode"
        >
          <button
            type="button"
            onClick={() => setMode('iso')}
            className={cn(
              'px-2 py-1 rounded-md transition-all cursor-pointer',
              mode === 'iso'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'opacity-70 hover:opacity-100'
            )}
          >
            ISO
          </button>
          <button
            type="button"
            onClick={() => setMode('ipo')}
            className={cn(
              'px-2 py-1 rounded-md transition-all cursor-pointer',
              mode === 'ipo'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'opacity-70 hover:opacity-100'
            )}
          >
            IPO
          </button>
        </div>

        {/* AI Generate / Revise Primary Button */}
        <button
          type="button"
          onClick={onOpenAi}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm shadow-indigo-600/25 transition-all cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">AI Generate / Revise</span>
          <span className="sm:hidden">AI</span>
        </button>

        {/* Direction Toggle (ISO mode only) */}
        {mode === 'iso' && (
          <button
            type="button"
            onClick={() => setDirection(direction === 'DOWN' ? 'RIGHT' : 'DOWN')}
            title={`Direction: ${direction === 'DOWN' ? 'Vertical (Top → Bottom)' : 'Horizontal (Left → Right)'}`}
            className={cn(
              'hidden lg:flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer',
              isDark
                ? 'border-slate-800 hover:bg-slate-800 text-slate-200'
                : 'border-slate-200 hover:bg-slate-100 text-slate-700'
            )}
          >
            {direction === 'DOWN' ? (
              <ArrowDown className="w-3.5 h-3.5 text-indigo-500" />
            ) : (
              <ArrowRight className="w-3.5 h-3.5 text-indigo-500" />
            )}
            <span>{direction === 'DOWN' ? 'DOWN' : 'RIGHT'}</span>
          </button>
        )}

        {/* Theme Picker */}
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              title="Visual Theme"
              className={cn(
                'flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                isDark
                  ? 'border-slate-800 hover:bg-slate-800 text-slate-200'
                  : 'border-slate-200 hover:bg-slate-100 text-slate-700'
              )}
            >
              <Palette className="w-3.5 h-3.5 text-indigo-500" />
              <span className="hidden lg:inline">{displayedTheme.name}</span>
              <ChevronDown className="w-3 h-3 opacity-60 hidden lg:inline" />
            </button>
          </DropdownMenu.Trigger>

          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={6}
              className={cn(menuContentClass, 'w-64')}
            >
              <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider opacity-60">
                {mode === 'ipo' ? '2 IPO Styles (PKM Ready)' : '5 Visual Themes'}
              </div>
              {availableThemes.map((tid) => {
                const t = THEMES[tid];
                const active =
                  mode === 'ipo' ? tid === effectiveIpoThemeId : tid === themeId;
                return (
                  <DropdownMenu.Item
                    key={tid}
                    onSelect={() => setTheme(tid)}
                    className={cn(
                      menuItemClass,
                      'justify-between py-2',
                      active && 'bg-indigo-600/10 text-indigo-600 dark:text-indigo-300'
                    )}
                  >
                    <div className="flex flex-col">
                      <span className="font-semibold flex items-center gap-1.5">
                        {t.name}
                        {active && <Check className="w-3 h-3" />}
                      </span>
                      <span className="text-[10px] opacity-65 font-normal">
                        {t.description}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {t.previewSwatches.map((hex, i) => (
                        <span
                          key={i}
                          className="w-3 h-3 rounded-full border border-black/15"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </DropdownMenu.Item>
                );
              })}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>

        {/* Sanity Check / Audit Warning Badge (ISO mode only) */}
        {mode === 'iso' && (
          <Popover.Root>
          <Popover.Trigger asChild>
            <button
              type="button"
              title="Flowchart Logic Sanity Check"
              className={cn(
                'flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                auditWarnings.length > 0
                  ? 'border-amber-400/70 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  : isDark
                  ? 'border-slate-800 hover:bg-slate-800 text-emerald-400'
                  : 'border-slate-200 hover:bg-slate-100 text-emerald-600'
              )}
            >
              {auditWarnings.length > 0 ? (
                <>
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>{auditWarnings.length}</span>
                </>
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
            </button>
          </Popover.Trigger>

          <Popover.Portal>
            <Popover.Content
              align="end"
              sideOffset={6}
              className={cn(menuContentClass, 'w-80 p-3')}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold">
                  Logic Sanity Check
                </span>
                <span
                  className={cn(
                    'text-[10px] px-2 py-0.5 rounded-full font-semibold',
                    auditWarnings.length === 0
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                      : 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                  )}
                >
                  {auditWarnings.length === 0
                    ? 'All checks passed'
                    : `${auditWarnings.length} issue${auditWarnings.length > 1 ? 's' : ''}`}
                </span>
              </div>

              {auditWarnings.length === 0 ? (
                <p className="text-xs opacity-70 leading-relaxed">
                  No dead-ends, unreachable orphans, or incomplete decision branches detected.
                </p>
              ) : (
                <ul className="space-y-1.5 max-h-56 overflow-y-auto">
                  {auditWarnings.map((w) => (
                    <li
                      key={w.id}
                      className={cn(
                        'flex items-start gap-2 rounded-lg p-2 text-xs leading-snug',
                        isDark ? 'bg-amber-950/40 text-amber-200' : 'bg-amber-50 text-amber-900'
                      )}
                    >
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                      <span>{w.message}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
        )}

        {/* Undo / Redo */}
        <div
          className={cn(
            'hidden sm:flex items-center rounded-lg border p-0.5',
            isDark ? 'border-slate-800' : 'border-slate-200'
          )}
        >
          <button
            type="button"
            disabled={pastLen === 0}
            onClick={undo}
            title="Undo (Ctrl+Z)"
            className={cn(
              'p-1 rounded-md transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed',
              isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
            )}
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={futureLen === 0}
            onClick={redo}
            title="Redo (Ctrl+Y)"
            className={cn(
              'p-1 rounded-md transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed',
              isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
            )}
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Share Link */}
        <button
          type="button"
          onClick={handleShare}
          title="Copy Shareable Link (#data=...)"
          className={cn(
            'flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer',
            isDark
              ? 'border-slate-800 hover:bg-slate-800 text-slate-200'
              : 'border-slate-200 hover:bg-slate-100 text-slate-700'
          )}
        >
          <Share2 className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Share</span>
        </button>

        {/* Export Menu */}
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              disabled={exporting}
              className={cn(
                'flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                isDark
                  ? 'border-slate-800 hover:bg-slate-800 text-slate-200'
                  : 'border-slate-200 hover:bg-slate-100 text-slate-700'
              )}
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {exporting ? 'Exporting...' : 'Export'}
              </span>
              <ChevronDown className="w-3 h-3 opacity-60" />
            </button>
          </DropdownMenu.Trigger>

          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={6}
              className={cn(menuContentClass, 'w-60')}
            >
              {/* Transparent toggle */}
              <div
                className="flex items-center justify-between px-2.5 py-2 text-xs border-b mb-1 border-slate-200/70 dark:border-slate-800"
                onClick={(e) => e.stopPropagation()}
              >
                <span className="font-medium">Transparent PNG/SVG</span>
                <Switch.Root
                  checked={transparentBg}
                  onCheckedChange={setTransparentBg}
                  className={cn(
                    'w-8 h-4.5 rounded-full transition-colors cursor-pointer relative',
                    transparentBg ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
                  )}
                >
                  <Switch.Thumb
                    className={cn(
                      'block w-3.5 h-3.5 rounded-full bg-white shadow-xs transition-transform',
                      transparentBg ? 'translate-x-4' : 'translate-x-0.5'
                    )}
                  />
                </Switch.Root>
              </div>

              <DropdownMenu.Item
                onSelect={() => handleExportPng(2)}
                className={menuItemClass}
              >
                <FileImage className="w-3.5 h-3.5 text-indigo-500" />
                <span>PNG Retina (2x)</span>
              </DropdownMenu.Item>
              <DropdownMenu.Item
                onSelect={() => handleExportPng(3)}
                className={menuItemClass}
              >
                <FileImage className="w-3.5 h-3.5 text-violet-500" />
                <span>PNG Ultra-Sharp (3x)</span>
              </DropdownMenu.Item>
              <DropdownMenu.Item
                onSelect={handleExportSvg}
                className={menuItemClass}
              >
                <FileCode2 className="w-3.5 h-3.5 text-emerald-500" />
                <span>Vector SVG</span>
              </DropdownMenu.Item>
              <DropdownMenu.Item
                onSelect={handleExportPdf}
                className={menuItemClass}
              >
                <FileText className="w-3.5 h-3.5 text-rose-500" />
                <span>Document PDF (A4 Auto-Fit)</span>
              </DropdownMenu.Item>

              <DropdownMenu.Separator
                className={cn(
                  'my-1 h-px',
                  isDark ? 'bg-slate-800' : 'bg-slate-200'
                )}
              />

              <DropdownMenu.Item
                onSelect={handleCopyDsl}
                className={menuItemClass}
              >
                <Copy className="w-3.5 h-3.5 opacity-70" />
                <span>Copy Mini-DSL</span>
              </DropdownMenu.Item>
              <DropdownMenu.Item
                onSelect={handleExportJson}
                className={menuItemClass}
              >
                <FileJson className="w-3.5 h-3.5 text-amber-500" />
                <span>Export JSON Backup</span>
              </DropdownMenu.Item>
              <DropdownMenu.Item
                onSelect={() => jsonInputRef.current?.click()}
                className={menuItemClass}
              >
                <Upload className="w-3.5 h-3.5 text-sky-500" />
                <span>Import JSON Backup</span>
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>

        {/* Hidden JSON import input */}
        <input
          ref={jsonInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={handleImportJson}
        />

        {/* Settings (Passcode / BYOK) */}
        <button
          type="button"
          onClick={onOpenSettings}
          title="AI Passcode & BYOK Settings"
          className={cn(
            'p-2 rounded-lg border transition-colors cursor-pointer',
            isDark
              ? 'border-slate-800 hover:bg-slate-800 text-slate-300'
              : 'border-slate-200 hover:bg-slate-100 text-slate-600'
          )}
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}

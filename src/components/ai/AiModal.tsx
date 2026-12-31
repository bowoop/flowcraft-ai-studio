'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as Tabs from '@radix-ui/react-tabs';
import {
  AlertCircle,
  FileText,
  Image as ImageIcon,
  Loader2,
  MessageSquarePlus,
  Settings2,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { useFlowStore } from '@/store/useFlowStore';
import {
  getStoredCustomApiKey,
  getStoredPasscode,
  hasAiCredentials,
} from '@/lib/ai-auth';
import type { AIFlowchartPayload, DiagramMode, IpoPayload } from '@/types/flow';
import { cn } from '@/lib/utils';

interface AiModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenSettings: () => void;
  isDark?: boolean;
  onToast: (message: string) => void;
}

const SAMPLE_PROPOSAL_TEXT = `Proses pengajuan peminjaman ruang laboratorium kampus dimulai saat mahasiswa mengisi formulir peminjaman online dan mengunggah surat izin praktikum. Sistem kemudian memeriksa ketersediaan jadwal ruangan di database. Jika ruangan sudah terpakai, sistem menampilkan jadwal alternatif dan mahasiswa diminta memilih ulang tanggal. Jika ruangan tersedia, permohonan dikirim ke Kepala Lab untuk verifikasi. Apabila disetujui, sistem secara paralel mencatat jadwal ke database, mengirim email konfirmasi ke mahasiswa, dan memberi notifikasi ke petugas lab. Jika ditolak, sistem mengirim alasan penolakan ke mahasiswa. Proses selesai.`;

const REVISION_SUGGESTIONS = [
  'Tambahkan langkah verifikasi email OTP sebelum proses utama',
  'Tambahkan penanganan error dan jalur coba ulang (loop)',
  'Sederhanakan alur menjadi lebih ringkas (maksimal 7 kotak)',
  'Tambahkan pencatatan log aktivitas ke database secara paralel',
];

async function compressImageFile(file: File): Promise<{
  base64: string;
  mimeType: string;
  originalKB: number;
  compressedKB: number;
}> {
  const originalKB = Math.round(file.size / 1024);

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxDim = 1600;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        let quality = 0.85;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);

        // Ensure payload stays cleanly under 2 MB
        while (dataUrl.length > 2_000_000 && quality > 0.4) {
          quality -= 0.12;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }

        const compressedKB = Math.round((dataUrl.length * 0.75) / 1024);
        resolve({
          base64: dataUrl,
          mimeType: 'image/jpeg',
          originalKB,
          compressedKB,
        });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function AiModal({
  open,
  onOpenChange,
  onOpenSettings,
  isDark = false,
  onToast,
}: AiModalProps) {
  const activeMode = useFlowStore((s) => s.mode);
  const applyAiPayload = useFlowStore((s) => s.applyAiPayload);
  const applyIpoPayload = useFlowStore((s) => s.applyIpoPayload);
  const getSimpleGraph = useFlowStore((s) => s.getSimpleGraph);
  const getIpoPayload = useFlowStore((s) => s.getIpoPayload);
  const nodeCount = useFlowStore((s) => s.nodes.length);
  const edgeCount = useFlowStore((s) => s.edges.length);
  const ipoRowCount = useFlowStore((s) => s.ipoRows.length);

  const [diagramMode, setDiagramMode] = useState<DiagramMode>(activeMode);
  const [tab, setTab] = useState<'sketch' | 'text' | 'revise'>('text');

  useEffect(() => {
    if (open) {
      setDiagramMode(activeMode);
    }
  }, [open, activeMode]);
  const [proposalText, setProposalText] = useState('');
  const [density, setDensity] = useState<'concise' | 'detailed'>('detailed');
  const [sketchNote, setSketchNote] = useState('');
  const [sketchPreview, setSketchPreview] = useState<{
    base64: string;
    mimeType: string;
    originalKB: number;
    compressedKB: number;
    name: string;
  } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [reviseInput, setReviseInput] = useState('');
  const [reviseHistory, setReviseHistory] = useState<string[]>([]);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const processImageFile = useCallback(async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid image file (PNG, JPG, WEBP).');
      return;
    }
    setErrorMsg(null);
    try {
      const compressed = await compressImageFile(file);
      setSketchPreview({
        ...compressed,
        name: file.name || 'clipboard-sketch.jpg',
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to compress image.');
    }
  }, []);

  // Support Ctrl+V clipboard paste anywhere while modal is open
  useEffect(() => {
    if (!open) return;
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            setTab('sketch');
            processImageFile(file);
          }
          break;
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [open, processImageFile]);

  const handleGenerate = async () => {
    setErrorMsg(null);
    setNeedsAuth(false);

    if (tab === 'sketch' && !sketchPreview) {
      setErrorMsg('Upload, drag-and-drop, or paste (Ctrl+V) a sketch image first.');
      return;
    }
    if (tab === 'text' && !proposalText.trim()) {
      setErrorMsg('Paste or type your procedure / proposal description first.');
      return;
    }
    if (tab === 'revise' && !reviseInput.trim()) {
      setErrorMsg('Enter an instruction for how you want to revise the flowchart.');
      return;
    }

    setLoading(true);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      const customKey = getStoredCustomApiKey();
      const passcode = getStoredPasscode();
      if (customKey) headers['x-custom-api-key'] = customKey;
      if (passcode) headers['x-app-passcode'] = passcode;

      const body =
        tab === 'sketch'
          ? {
              diagramMode,
              mode: 'sketch',
              imageBase64: sketchPreview?.base64,
              mimeType: sketchPreview?.mimeType,
              text: sketchNote.trim() || undefined,
              density,
            }
          : tab === 'revise'
          ? {
              diagramMode,
              mode: 'revise',
              text: reviseInput.trim(),
              density,
              ...(diagramMode === 'ipo'
                ? { currentIpo: getIpoPayload() }
                : { currentGraph: getSimpleGraph() }),
            }
          : {
              diagramMode,
              mode: 'text',
              text: proposalText.trim(),
              density,
            };

      const res = await fetch('/api/generate', {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401 || res.status === 503 || data.code === 'UNAUTHORIZED') {
          setNeedsAuth(true);
        }
        setErrorMsg(data.error || 'Failed to generate flowchart.');
        return;
      }

      if (diagramMode === 'ipo' || data.mode === 'ipo') {
        const ipoPayload = data as IpoPayload;
        applyIpoPayload(ipoPayload);
        if (tab === 'revise') {
          setReviseHistory((prev) => [reviseInput.trim(), ...prev].slice(0, 6));
          setReviseInput('');
          onToast(`IPO Matrix revised (${ipoPayload.rows.length} rows)`);
        } else {
          onToast(`Generated IPO Matrix "${ipoPayload.title}" (${ipoPayload.rows.length} rows)`);
        }
      } else {
        const payload = data as AIFlowchartPayload;
        applyAiPayload(payload);

        if (tab === 'revise') {
          setReviseHistory((prev) => [reviseInput.trim(), ...prev].slice(0, 6));
          setReviseInput('');
          onToast(`Flowchart revised (${payload.nodes.length} nodes)`);
        } else {
          onToast(`Generated "${payload.title}" (${payload.nodes.length} nodes)`);
        }
      }

      onOpenChange(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Network error calling AI service.'
      );
    } finally {
      setLoading(false);
    }
  };

  const credsConfigured = open ? hasAiCredentials() : true;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs animate-in fade-in duration-150" />
        <Dialog.Content
          className={cn(
            'fixed left-1/2 top-1/2 z-50 w-[94vw] max-w-2xl max-h-[90vh] overflow-y-auto -translate-x-1/2 -translate-y-1/2 rounded-2xl border p-6 shadow-2xl focus:outline-none',
            isDark
              ? 'bg-slate-900 border-slate-700 text-slate-100'
              : 'bg-white border-slate-200 text-slate-900'
          )}
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-4 mb-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-600/25">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <Dialog.Title className="text-lg font-semibold tracking-tight">
                  FlowCraft AI Assistant
                </Dialog.Title>
                <Dialog.Description className="text-xs opacity-70 mt-0.5">
                  Powered by <code className="font-mono">gemini-3.5-flash-lite</code> · Structured JSON → Mini-DSL → ELK Auto-Layout
                </Dialog.Description>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onOpenSettings}
                title="AI Passcode & BYOK Settings"
                className={cn(
                  'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                  credsConfigured
                    ? isDark
                      ? 'border-slate-700 hover:bg-slate-800 text-slate-300'
                      : 'border-slate-200 hover:bg-slate-100 text-slate-700'
                    : 'border-amber-400 bg-amber-500/10 text-amber-600 dark:text-amber-300'
                )}
              >
                <Settings2 className="w-3.5 h-3.5" />
                <span>{credsConfigured ? 'Access' : 'Set Passcode / Key'}</span>
              </button>

              <Dialog.Close asChild>
                <button
                  type="button"
                  className={cn(
                    'p-1.5 rounded-lg transition-colors cursor-pointer',
                    isDark ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'
                  )}
                >
                  <X className="w-4 h-4" />
                </button>
              </Dialog.Close>
            </div>
          </div>

          {/* Target Diagram Format Selector */}
          <div className="flex items-center justify-between gap-2 mb-4 px-3 py-2 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
            <span className="text-xs font-medium opacity-80">
              Format Output:
            </span>
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setDiagramMode('iso')}
                className={cn(
                  'px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer',
                  diagramMode === 'iso'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'opacity-70 hover:opacity-100'
                )}
              >
                ISO Flowchart
              </button>
              <button
                type="button"
                onClick={() => setDiagramMode('ipo')}
                className={cn(
                  'px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer',
                  diagramMode === 'ipo'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'opacity-70 hover:opacity-100'
                )}
              >
                IPO Matrix (Input · Proses · Output)
              </button>
            </div>
          </div>

          <Tabs.Root
            value={tab}
            onValueChange={(v) => {
              setTab(v as 'sketch' | 'text' | 'revise');
              setErrorMsg(null);
            }}
          >
            <Tabs.List
              className={cn(
                'grid grid-cols-3 gap-1 p-1 rounded-xl mb-5',
                isDark ? 'bg-slate-950 border border-slate-800' : 'bg-slate-100'
              )}
            >
              <Tabs.Trigger
                value="sketch"
                className={cn(
                  'flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-medium transition-all cursor-pointer',
                  tab === 'sketch'
                    ? isDark
                      ? 'bg-slate-800 text-white shadow-xs'
                      : 'bg-white text-indigo-600 shadow-xs'
                    : 'opacity-70 hover:opacity-100'
                )}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Sketsa → Flow</span>
              </Tabs.Trigger>
              <Tabs.Trigger
                value="text"
                className={cn(
                  'flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-medium transition-all cursor-pointer',
                  tab === 'text'
                    ? isDark
                      ? 'bg-slate-800 text-white shadow-xs'
                      : 'bg-white text-indigo-600 shadow-xs'
                    : 'opacity-70 hover:opacity-100'
                )}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Teks Proposal</span>
              </Tabs.Trigger>
              <Tabs.Trigger
                value="revise"
                className={cn(
                  'flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-medium transition-all cursor-pointer',
                  tab === 'revise'
                    ? isDark
                      ? 'bg-slate-800 text-white shadow-xs'
                      : 'bg-white text-indigo-600 shadow-xs'
                    : 'opacity-70 hover:opacity-100'
                )}
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                <span>Chat Revisi</span>
              </Tabs.Trigger>
            </Tabs.List>

            {/* Tab 1: Sketch to Flowchart */}
            <Tabs.Content value="sketch" className="space-y-4">
              {!sketchPreview ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) processImageFile(file);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className={cn(
                    'flex flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed p-8 text-center transition-all cursor-pointer',
                    isDragging
                      ? 'border-indigo-500 bg-indigo-500/10'
                      : isDark
                      ? 'border-slate-700 hover:border-indigo-500/70 bg-slate-950/60'
                      : 'border-slate-300 hover:border-indigo-400 bg-slate-50/70'
                  )}
                >
                  <div className="w-12 h-12 rounded-2xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center">
                    <Upload className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">
                      Drop sketch image, click to upload, or press{' '}
                      <kbd className="px-1.5 py-0.5 text-xs font-mono rounded bg-slate-200 dark:bg-slate-800">
                        Ctrl+V
                      </kbd>
                    </p>
                    <p className="text-xs opacity-65 mt-1">
                      Works with paper photos, whiteboard snapshots, MS Paint, or screenshots · Auto-compressed &lt; 2 MB
                    </p>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) processImageFile(file);
                    }}
                  />
                </div>
              ) : (
                <div
                  className={cn(
                    'rounded-2xl border p-3 space-y-2',
                    isDark ? 'border-slate-700 bg-slate-950' : 'border-slate-200 bg-slate-50'
                  )}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium truncate max-w-[70%]">
                      {sketchPreview.name}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] opacity-65">
                        {sketchPreview.originalKB} KB → {sketchPreview.compressedKB} KB
                      </span>
                      <button
                        type="button"
                        onClick={() => setSketchPreview(null)}
                        className="p-1 rounded-md text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                        title="Remove image"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="relative rounded-xl overflow-hidden bg-white max-h-56 flex items-center justify-center border border-slate-200/70">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={sketchPreview.base64}
                      alt="Uploaded sketch preview"
                      className="max-h-56 w-auto object-contain"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-medium opacity-80">
                  Catatan Tambahan (Opsional)
                </label>
                <input
                  type="text"
                  value={sketchNote}
                  onChange={(e) => setSketchNote(e.target.value)}
                  placeholder="Misal: rapikan bahasa Indonesia baku, pastikan panah kembali ke input..."
                  className={cn(
                    'w-full rounded-xl border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500/40',
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100 placeholder:text-slate-500'
                      : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400'
                  )}
                />
              </div>
            </Tabs.Content>

            {/* Tab 2: Proposal Text to Flowchart */}
            <Tabs.Content value="text" className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium opacity-80">
                    Tempel Paragraf Proposal, SOP, atau Algoritma
                  </label>
                  <button
                    type="button"
                    onClick={() => setProposalText(SAMPLE_PROPOSAL_TEXT)}
                    className="text-xs font-medium text-indigo-500 hover:underline cursor-pointer"
                  >
                    Isi Contoh Proposal
                  </button>
                </div>
                <textarea
                  value={proposalText}
                  onChange={(e) => setProposalText(e.target.value)}
                  rows={6}
                  placeholder="Jelaskan alur kerja atau tempel paragraf dari proposal / skripsi / dokumentasi sistem..."
                  className={cn(
                    'w-full rounded-xl border p-3 text-sm leading-relaxed outline-none focus:ring-2 focus:ring-indigo-500/40 resize-none',
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100 placeholder:text-slate-500'
                      : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400'
                  )}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium opacity-80">
                  Kepadatan Diagram:
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDensity('concise')}
                    className={cn(
                      'px-3 py-1.5 rounded-xl border text-xs font-medium transition-all cursor-pointer',
                      density === 'concise'
                        ? 'border-indigo-500 bg-indigo-600/15 text-indigo-600 dark:text-indigo-300'
                        : isDark
                        ? 'border-slate-700 hover:bg-slate-800'
                        : 'border-slate-200 hover:bg-slate-50'
                    )}
                  >
                    Ringkas (5–8 kotak)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDensity('detailed')}
                    className={cn(
                      'px-3 py-1.5 rounded-xl border text-xs font-medium transition-all cursor-pointer',
                      density === 'detailed'
                        ? 'border-indigo-500 bg-indigo-600/15 text-indigo-600 dark:text-indigo-300'
                        : isDark
                        ? 'border-slate-700 hover:bg-slate-800'
                        : 'border-slate-200 hover:bg-slate-50'
                    )}
                  >
                    Detail (Langkah Lengkap)
                  </button>
                </div>
              </div>
            </Tabs.Content>

            {/* Tab 3: Iterative Chat Revise */}
            <Tabs.Content value="revise" className="space-y-4">
              <div
                className={cn(
                  'rounded-xl border px-3.5 py-2.5 text-xs flex items-center justify-between',
                  isDark
                    ? 'border-slate-800 bg-slate-950/70 text-slate-300'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
                )}
              >
                <span>
                  Active Canvas Context:{' '}
                  {diagramMode === 'ipo' ? (
                    <strong>{ipoRowCount} IPO rows</strong>
                  ) : (
                    <>
                      <strong>{nodeCount} nodes</strong>,{' '}
                      <strong>{edgeCount} edges</strong>
                    </>
                  )}
                </span>
                <span className="text-[11px] opacity-70">
                  Unrelated nodes are preserved
                </span>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium opacity-80">
                  Instruksi Revisi (Bahasa Natural)
                </label>
                <textarea
                  value={reviseInput}
                  onChange={(e) => setReviseInput(e.target.value)}
                  rows={4}
                  placeholder='Misal: "Tambahkan validasi kupon diskon sebelum proses pembayaran, dan jika gagal balik ke input data"'
                  className={cn(
                    'w-full rounded-xl border p-3 text-sm leading-relaxed outline-none focus:ring-2 focus:ring-indigo-500/40 resize-none',
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100 placeholder:text-slate-500'
                      : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400'
                  )}
                />
              </div>

              <div className="space-y-1.5">
                <span className="text-[11px] font-medium opacity-65">
                  Contoh cepat:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {REVISION_SUGGESTIONS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setReviseInput(chip)}
                      className={cn(
                        'px-2.5 py-1 rounded-full border text-[11px] transition-colors cursor-pointer',
                        isDark
                          ? 'border-slate-700 hover:border-indigo-500 hover:bg-slate-800 text-slate-300'
                          : 'border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/50 text-slate-600'
                      )}
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>

              {reviseHistory.length > 0 && (
                <div className="space-y-1 pt-1">
                  <span className="text-[11px] font-medium opacity-65">
                    Revisi sesi ini:
                  </span>
                  <div className="space-y-1">
                    {reviseHistory.map((item, idx) => (
                      <div
                        key={idx}
                        className="text-xs opacity-75 truncate pl-2 border-l-2 border-indigo-500/50"
                      >
                        {item}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Tabs.Content>
          </Tabs.Root>

          {/* Error Display */}
          {errorMsg && (
            <div className="mt-4 flex items-start justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-600 dark:text-rose-300">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
              {needsAuth && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="shrink-0 px-2.5 py-1 rounded-lg bg-rose-600 text-white font-medium hover:bg-rose-700 cursor-pointer"
                >
                  Open Settings
                </button>
              )}
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 mt-6 pt-4 border-t border-slate-200/80 dark:border-slate-800">
            <Dialog.Close asChild>
              <button
                type="button"
                disabled={loading}
                className={cn(
                  'px-4 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer',
                  isDark ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-100 text-slate-600'
                )}
              >
                Cancel
              </button>
            </Dialog.Close>

            <button
              type="button"
              disabled={loading}
              onClick={handleGenerate}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white shadow-md shadow-indigo-600/20 transition-all cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Generating Flowchart...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  <span>
                    {tab === 'revise' ? 'Apply AI Revision' : 'Generate Flowchart'}
                  </span>
                </>
              )}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

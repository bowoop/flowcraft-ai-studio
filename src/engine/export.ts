import { toPng, toSvg } from 'html-to-image';
import { jsPDF } from 'jspdf';
import LZString from 'lz-string';
import { getNodesBounds, getViewportForBounds } from '@xyflow/react';
import { THEMES } from '@/lib/themes';
import type { DiagramMode, FlowNode, LayoutDirection, ThemeId } from '@/types/flow';

export interface SharePayload {
  title: string;
  dslText: string;
  theme: ThemeId;
  direction: LayoutDirection;
  mode?: DiagramMode;
}

export function encodeShareUrl(payload: SharePayload): string {
  const compressed = LZString.compressToEncodedURIComponent(
    JSON.stringify(payload)
  );
  if (typeof window === 'undefined') return `#data=${compressed}`;
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#data=${compressed}`;
}

export function decodeShareHash(hash: string): SharePayload | null {
  if (!hash || !hash.includes('data=')) return null;
  try {
    const raw = hash.replace(/^#/, '');
    const params = new URLSearchParams(raw);
    const encoded = params.get('data');
    if (!encoded) return null;
    const json = LZString.decompressFromEncodedURIComponent(encoded);
    if (!json) return null;
    const parsed = JSON.parse(json) as Partial<SharePayload>;
    if (typeof parsed.dslText !== 'string') return null;
    return {
      title: parsed.title || 'Shared Flowchart',
      dslText: parsed.dslText,
      theme: (parsed.theme && parsed.theme in THEMES
        ? parsed.theme
        : 'canva-clean') as ThemeId,
      direction: parsed.direction === 'RIGHT' ? 'RIGHT' : 'DOWN',
      mode: parsed.mode === 'ipo' ? 'ipo' : 'iso',
    };
  } catch {
    return null;
  }
}

function slugify(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'flowchart'
  );
}

function triggerDownload(url: string, filename: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function getExportDimensions(nodes: FlowNode[]) {
  const bounds = getNodesBounds(nodes);
  const padding = 64;
  const width = Math.max(480, Math.ceil(bounds.width + padding * 2));
  const height = Math.max(360, Math.ceil(bounds.height + padding * 2));
  const viewport = getViewportForBounds(bounds, width, height, 0.2, 2, 0.12);
  return { width, height, viewport };
}

function exportFilter(node: HTMLElement): boolean {
  if (!node || !node.classList) return true;
  if (
    node.classList.contains('no-export') ||
    node.classList.contains('react-flow__minimap') ||
    node.classList.contains('react-flow__controls') ||
    node.classList.contains('react-flow__panel') ||
    node.classList.contains('react-flow__background')
  ) {
    return false;
  }
  return true;
}

function getTargetElement(mode: DiagramMode): {
  el: HTMLElement;
  isIpo: boolean;
} {
  if (mode === 'ipo') {
    const ipoEl = document.getElementById('ipo-export-root');
    if (!ipoEl) throw new Error('IPO matrix canvas not found');
    return { el: ipoEl, isIpo: true };
  }
  const viewportEl = document.querySelector(
    '.react-flow__viewport'
  ) as HTMLElement | null;
  if (!viewportEl) throw new Error('Canvas viewport not found');
  return { el: viewportEl, isIpo: false };
}

export async function exportPng(options: {
  nodes: FlowNode[];
  title: string;
  themeId: ThemeId;
  pixelRatio: 2 | 3;
  transparent: boolean;
  mode?: DiagramMode;
}) {
  const mode = options.mode ?? 'iso';
  const { el, isIpo } = getTargetElement(mode);
  const theme = THEMES[options.themeId] ?? THEMES['canva-clean'];
  const bg = options.transparent ? 'transparent' : theme.canvasBg;

  let dataUrl: string;
  if (isIpo) {
    dataUrl = await toPng(el, {
      backgroundColor: bg,
      pixelRatio: options.pixelRatio,
      filter: exportFilter,
    });
  } else {
    const { width, height, viewport } = getExportDimensions(options.nodes);
    dataUrl = await toPng(el, {
      backgroundColor: bg,
      width,
      height,
      pixelRatio: options.pixelRatio,
      filter: exportFilter,
      style: {
        width: `${width}px`,
        height: `${height}px`,
        transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
      },
    });
  }

  triggerDownload(
    dataUrl,
    `${slugify(options.title)}-${options.pixelRatio}x.png`
  );
}

export async function exportSvg(options: {
  nodes: FlowNode[];
  title: string;
  themeId: ThemeId;
  transparent: boolean;
  mode?: DiagramMode;
}) {
  const mode = options.mode ?? 'iso';
  const { el, isIpo } = getTargetElement(mode);
  const theme = THEMES[options.themeId] ?? THEMES['canva-clean'];
  const bg = options.transparent ? 'transparent' : theme.canvasBg;

  let dataUrl: string;
  if (isIpo) {
    dataUrl = await toSvg(el, {
      backgroundColor: bg,
      filter: exportFilter,
    });
  } else {
    const { width, height, viewport } = getExportDimensions(options.nodes);
    dataUrl = await toSvg(el, {
      backgroundColor: bg,
      width,
      height,
      filter: exportFilter,
      style: {
        width: `${width}px`,
        height: `${height}px`,
        transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
      },
    });
  }

  triggerDownload(dataUrl, `${slugify(options.title)}.svg`);
}

export async function exportPdf(options: {
  nodes: FlowNode[];
  title: string;
  themeId: ThemeId;
  mode?: DiagramMode;
}) {
  const mode = options.mode ?? 'iso';
  const { el, isIpo } = getTargetElement(mode);
  const theme = THEMES[options.themeId] ?? THEMES['canva-clean'];

  let dataUrl: string;
  let width: number;
  let height: number;

  if (isIpo) {
    const rect = el.getBoundingClientRect();
    width = Math.max(400, Math.ceil(el.scrollWidth || rect.width));
    height = Math.max(300, Math.ceil(el.scrollHeight || rect.height));
    dataUrl = await toPng(el, {
      backgroundColor: theme.canvasBg,
      pixelRatio: 2.5,
      filter: exportFilter,
    });
  } else {
    const dims = getExportDimensions(options.nodes);
    width = dims.width;
    height = dims.height;
    dataUrl = await toPng(el, {
      backgroundColor: theme.canvasBg,
      width,
      height,
      pixelRatio: 2.5,
      filter: exportFilter,
      style: {
        width: `${width}px`,
        height: `${height}px`,
        transform: `translate(${dims.viewport.x}px, ${dims.viewport.y}px) scale(${dims.viewport.zoom})`,
      },
    });
  }

  const orientation = width > height ? 'landscape' : 'portrait';
  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
  });

  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 12;
  const maxW = pageW - margin * 2;
  const maxH = pageH - margin * 2 - 10;

  const ratio = Math.min(maxW / width, maxH / height);
  const renderW = width * ratio;
  const renderH = height * ratio;
  const x = (pageW - renderW) / 2;
  const y = margin + 8 + (maxH - renderH) / 2;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12);
  pdf.setTextColor(30, 41, 59);
  pdf.text(options.title, margin, margin + 4);

  pdf.addImage(dataUrl, 'PNG', x, y, renderW, renderH, undefined, 'FAST');
  pdf.save(`${slugify(options.title)}.pdf`);
}

export function exportJsonFile(payload: SharePayload) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  triggerDownload(url, `${slugify(payload.title)}.flowcraft.json`);
  URL.revokeObjectURL(url);
}

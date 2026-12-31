import type { NodeAccent, NodeShape, ThemeId } from '@/types/flow';

export interface ShapeStyle {
  bg: string;
  border: string;
  text: string;
  shadow: string;
}

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  description: string;
  isDark: boolean;
  canvasBg: string;
  dotColor: string;
  edgeColor: string;
  loopEdgeColor: string;
  edgeLabelBg: string;
  edgeLabelBorder: string;
  edgeLabelText: string;
  selectionRing: string;
  minimapBg: string;
  minimapMask: string;
  minimapNode: string;
  previewSwatches: [string, string, string];
  shapes: Record<NodeShape, ShapeStyle>;
}

export const THEMES: Record<ThemeId, ThemeConfig> = {
  'canva-clean': {
    id: 'canva-clean',
    name: 'Canva Clean',
    description: 'Crisp studio palette with refined pastel tints',
    isDark: false,
    canvasBg: '#F8FAFC',
    dotColor: '#CBD5E1',
    edgeColor: '#64748B',
    loopEdgeColor: '#6366F1',
    edgeLabelBg: '#FFFFFF',
    edgeLabelBorder: '#CBD5E1',
    edgeLabelText: '#334155',
    selectionRing: '#4F46E5',
    minimapBg: '#FFFFFF',
    minimapMask: 'rgba(241, 245, 249, 0.72)',
    minimapNode: '#94A3B8',
    previewSwatches: ['#4F46E5', '#10B981', '#F59E0B'],
    shapes: {
      start: {
        bg: '#ECFDF5',
        border: '#10B981',
        text: '#065F46',
        shadow: '0 4px 12px rgba(16, 185, 129, 0.14)',
      },
      end: {
        bg: '#FFF1F2',
        border: '#F43F5E',
        text: '#9F1239',
        shadow: '0 4px 12px rgba(244, 63, 94, 0.14)',
      },
      process: {
        bg: '#FFFFFF',
        border: '#6366F1',
        text: '#1E293B',
        shadow: '0 4px 14px rgba(15, 23, 42, 0.07)',
      },
      decision: {
        bg: '#FFFBEB',
        border: '#F59E0B',
        text: '#78350F',
        shadow: '0 4px 12px rgba(245, 158, 11, 0.14)',
      },
      io: {
        bg: '#F0F9FF',
        border: '#0EA5E9',
        text: '#0C4A6E',
        shadow: '0 4px 12px rgba(14, 165, 233, 0.14)',
      },
      database: {
        bg: '#F5F3FF',
        border: '#8B5CF6',
        text: '#4C1D95',
        shadow: '0 4px 12px rgba(139, 92, 246, 0.14)',
      },
      subroutine: {
        bg: '#EEF2FF',
        border: '#4F46E5',
        text: '#312E81',
        shadow: '0 4px 12px rgba(79, 70, 229, 0.14)',
      },
    },
  },

  'corporate-slate': {
    id: 'corporate-slate',
    name: 'Corporate Slate',
    description: 'Executive navy & cool steel presentation style',
    isDark: false,
    canvasBg: '#F1F5F9',
    dotColor: '#CBD5E1',
    edgeColor: '#475569',
    loopEdgeColor: '#2563EB',
    edgeLabelBg: '#FFFFFF',
    edgeLabelBorder: '#94A3B8',
    edgeLabelText: '#1E293B',
    selectionRing: '#1D4ED8',
    minimapBg: '#FFFFFF',
    minimapMask: 'rgba(226, 232, 240, 0.72)',
    minimapNode: '#64748B',
    previewSwatches: ['#0F172A', '#2563EB', '#475569'],
    shapes: {
      start: {
        bg: '#0F172A',
        border: '#0F172A',
        text: '#F8FAFC',
        shadow: '0 4px 12px rgba(15, 23, 42, 0.18)',
      },
      end: {
        bg: '#334155',
        border: '#1E293B',
        text: '#F8FAFC',
        shadow: '0 4px 12px rgba(15, 23, 42, 0.16)',
      },
      process: {
        bg: '#FFFFFF',
        border: '#334155',
        text: '#0F172A',
        shadow: '0 2px 8px rgba(15, 23, 42, 0.08)',
      },
      decision: {
        bg: '#EFF6FF',
        border: '#2563EB',
        text: '#1E3A8A',
        shadow: '0 2px 10px rgba(37, 99, 235, 0.12)',
      },
      io: {
        bg: '#F8FAFC',
        border: '#0284C7',
        text: '#0F172A',
        shadow: '0 2px 8px rgba(2, 132, 199, 0.1)',
      },
      database: {
        bg: '#E2E8F0',
        border: '#475569',
        text: '#0F172A',
        shadow: '0 2px 8px rgba(15, 23, 42, 0.1)',
      },
      subroutine: {
        bg: '#F1F5F9',
        border: '#1E40AF',
        text: '#1E3A8A',
        shadow: '0 2px 8px rgba(30, 64, 175, 0.1)',
      },
    },
  },

  'academic-mono': {
    id: 'academic-mono',
    name: 'Academic Mono',
    description: 'High-contrast monochrome for papers & thesis',
    isDark: false,
    canvasBg: '#FFFFFF',
    dotColor: '#D4D4D8',
    edgeColor: '#18181B',
    loopEdgeColor: '#52525B',
    edgeLabelBg: '#FFFFFF',
    edgeLabelBorder: '#18181B',
    edgeLabelText: '#09090B',
    selectionRing: '#18181B',
    minimapBg: '#FAFAFA',
    minimapMask: 'rgba(244, 244, 245, 0.72)',
    minimapNode: '#52525B',
    previewSwatches: ['#18181B', '#71717A', '#FFFFFF'],
    shapes: {
      start: {
        bg: '#18181B',
        border: '#18181B',
        text: '#FFFFFF',
        shadow: 'none',
      },
      end: {
        bg: '#18181B',
        border: '#18181B',
        text: '#FFFFFF',
        shadow: 'none',
      },
      process: {
        bg: '#FFFFFF',
        border: '#18181B',
        text: '#09090B',
        shadow: 'none',
      },
      decision: {
        bg: '#FAFAFA',
        border: '#18181B',
        text: '#09090B',
        shadow: 'none',
      },
      io: {
        bg: '#F4F4F5',
        border: '#18181B',
        text: '#09090B',
        shadow: 'none',
      },
      database: {
        bg: '#F4F4F5',
        border: '#18181B',
        text: '#09090B',
        shadow: 'none',
      },
      subroutine: {
        bg: '#FFFFFF',
        border: '#18181B',
        text: '#09090B',
        shadow: 'none',
      },
    },
  },

  'warm-notion': {
    id: 'warm-notion',
    name: 'Warm Notion',
    description: 'Editorial parchment tones with earthy accents',
    isDark: false,
    canvasBg: '#FAF8F5',
    dotColor: '#DDD6C9',
    edgeColor: '#78716C',
    loopEdgeColor: '#D97706',
    edgeLabelBg: '#FFFDF9',
    edgeLabelBorder: '#D6D0C4',
    edgeLabelText: '#44403C',
    selectionRing: '#C2410C',
    minimapBg: '#FFFDF9',
    minimapMask: 'rgba(245, 240, 232, 0.75)',
    minimapNode: '#A8A29E',
    previewSwatches: ['#C2410C', '#65A30D', '#B45309'],
    shapes: {
      start: {
        bg: '#ECFCCB',
        border: '#65A30D',
        text: '#365314',
        shadow: '0 3px 10px rgba(101, 163, 13, 0.12)',
      },
      end: {
        bg: '#FFEDD5',
        border: '#EA580C',
        text: '#7C2D12',
        shadow: '0 3px 10px rgba(234, 88, 12, 0.12)',
      },
      process: {
        bg: '#FFFDF9',
        border: '#A8A29E',
        text: '#292524',
        shadow: '0 3px 10px rgba(41, 37, 36, 0.06)',
      },
      decision: {
        bg: '#FEF3C7',
        border: '#D97706',
        text: '#78350F',
        shadow: '0 3px 10px rgba(217, 119, 6, 0.12)',
      },
      io: {
        bg: '#E0F2FE',
        border: '#0284C7',
        text: '#0C4A6E',
        shadow: '0 3px 10px rgba(2, 132, 199, 0.1)',
      },
      database: {
        bg: '#F3E8FF',
        border: '#9333EA',
        text: '#581C87',
        shadow: '0 3px 10px rgba(147, 51, 234, 0.1)',
      },
      subroutine: {
        bg: '#F5F5F4',
        border: '#78716C',
        text: '#292524',
        shadow: '0 3px 10px rgba(41, 37, 36, 0.07)',
      },
    },
  },

  'midnight-pro': {
    id: 'midnight-pro',
    name: 'Midnight Pro',
    description: 'Deep slate dark mode with crisp luminous edges',
    isDark: true,
    canvasBg: '#0B1120',
    dotColor: '#1E293B',
    edgeColor: '#64748B',
    loopEdgeColor: '#38BDF8',
    edgeLabelBg: '#1E293B',
    edgeLabelBorder: '#475569',
    edgeLabelText: '#E2E8F0',
    selectionRing: '#38BDF8',
    minimapBg: '#0F172A',
    minimapMask: 'rgba(11, 17, 32, 0.72)',
    minimapNode: '#475569',
    previewSwatches: ['#38BDF8', '#34D399', '#A78BFA'],
    shapes: {
      start: {
        bg: '#064E3B',
        border: '#34D399',
        text: '#ECFDF5',
        shadow: '0 4px 16px rgba(52, 211, 153, 0.16)',
      },
      end: {
        bg: '#4C0519',
        border: '#FB7185',
        text: '#FFF1F2',
        shadow: '0 4px 16px rgba(251, 113, 133, 0.16)',
      },
      process: {
        bg: '#1E293B',
        border: '#60A5FA',
        text: '#F1F5F9',
        shadow: '0 4px 16px rgba(0, 0, 0, 0.35)',
      },
      decision: {
        bg: '#451A03',
        border: '#FBBF24',
        text: '#FEF3C7',
        shadow: '0 4px 16px rgba(251, 191, 36, 0.16)',
      },
      io: {
        bg: '#0C4A6E',
        border: '#38BDF8',
        text: '#E0F2FE',
        shadow: '0 4px 16px rgba(56, 189, 248, 0.16)',
      },
      database: {
        bg: '#2E1065',
        border: '#A78BFA',
        text: '#EDE9FE',
        shadow: '0 4px 16px rgba(167, 139, 250, 0.16)',
      },
      subroutine: {
        bg: '#1E1B4B',
        border: '#818CF8',
        text: '#E0E7FF',
        shadow: '0 4px 16px rgba(129, 140, 248, 0.16)',
      },
    },
  },
};

export interface AccentPalette {
  id: NodeAccent;
  label: string;
  swatch: string;
  light: ShapeStyle;
  dark: ShapeStyle;
}

export const ACCENT_PALETTES: AccentPalette[] = [
  {
    id: 'default',
    label: 'Theme Default',
    swatch: '#94A3B8',
    light: { bg: '#FFFFFF', border: '#64748B', text: '#1E293B', shadow: '0 3px 10px rgba(15, 23, 42, 0.08)' },
    dark: { bg: '#1E293B', border: '#64748B', text: '#F1F5F9', shadow: '0 4px 14px rgba(0, 0, 0, 0.35)' },
  },
  {
    id: 'indigo',
    label: 'Indigo',
    swatch: '#6366F1',
    light: { bg: '#EEF2FF', border: '#6366F1', text: '#312E81', shadow: '0 4px 12px rgba(99, 102, 241, 0.15)' },
    dark: { bg: '#1E1B4B', border: '#818CF8', text: '#E0E7FF', shadow: '0 4px 14px rgba(129, 140, 248, 0.2)' },
  },
  {
    id: 'emerald',
    label: 'Emerald',
    swatch: '#10B981',
    light: { bg: '#ECFDF5', border: '#10B981', text: '#065F46', shadow: '0 4px 12px rgba(16, 185, 129, 0.15)' },
    dark: { bg: '#064E3B', border: '#34D399', text: '#ECFDF5', shadow: '0 4px 14px rgba(52, 211, 153, 0.2)' },
  },
  {
    id: 'amber',
    label: 'Amber',
    swatch: '#F59E0B',
    light: { bg: '#FFFBEB', border: '#F59E0B', text: '#78350F', shadow: '0 4px 12px rgba(245, 158, 11, 0.15)' },
    dark: { bg: '#451A03', border: '#FBBF24', text: '#FEF3C7', shadow: '0 4px 14px rgba(251, 191, 36, 0.2)' },
  },
  {
    id: 'rose',
    label: 'Rose',
    swatch: '#F43F5E',
    light: { bg: '#FFF1F2', border: '#F43F5E', text: '#9F1239', shadow: '0 4px 12px rgba(244, 63, 94, 0.15)' },
    dark: { bg: '#4C0519', border: '#FB7185', text: '#FFF1F2', shadow: '0 4px 14px rgba(251, 113, 133, 0.2)' },
  },
  {
    id: 'sky',
    label: 'Sky',
    swatch: '#0EA5E9',
    light: { bg: '#F0F9FF', border: '#0EA5E9', text: '#0C4A6E', shadow: '0 4px 12px rgba(14, 165, 233, 0.15)' },
    dark: { bg: '#0C4A6E', border: '#38BDF8', text: '#E0F2FE', shadow: '0 4px 14px rgba(56, 189, 248, 0.2)' },
  },
  {
    id: 'violet',
    label: 'Violet',
    swatch: '#8B5CF6',
    light: { bg: '#F5F3FF', border: '#8B5CF6', text: '#4C1D95', shadow: '0 4px 12px rgba(139, 92, 246, 0.15)' },
    dark: { bg: '#2E1065', border: '#A78BFA', text: '#EDE9FE', shadow: '0 4px 14px rgba(167, 139, 250, 0.2)' },
  },
];

export function resolveNodeStyle(
  themeId: ThemeId,
  shape: NodeShape,
  accent?: NodeAccent
): ShapeStyle {
  const theme = THEMES[themeId] ?? THEMES['canva-clean'];
  if (accent && accent !== 'default') {
    const palette = ACCENT_PALETTES.find((p) => p.id === accent);
    if (palette) {
      return theme.isDark ? palette.dark : palette.light;
    }
  }
  return theme.shapes[shape] ?? theme.shapes.process;
}

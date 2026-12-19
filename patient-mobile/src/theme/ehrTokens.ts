import { Platform } from 'react-native';

/**
 * MediCore EHR Mobile Design Tokens
 * Exact visual match to frontend/lib/ehrTokens.ts
 */
export const ehrTokens = {
  colors: {
    pageBg: '#F3F4F6',
    panelBg: '#FFFFFF',
    panelBorder: '#D1D5DB',
    subtleBorder: '#E5E7EB',
    headerBg: '#FFFFFF',
    tableHeaderBg: '#F9FAFB',
    rowHoverBg: '#F3F4F6',

    textPrimary: '#111827',
    textSecondary: '#4B5563',
    textMuted: '#6B7280',

    primaryBlue: '#1D4ED8',
    primaryBluePressed: '#1E40AF',
    primaryBlueBg: '#EFF6FF',
    primaryBlueBorder: '#BFDBFE',

    alertRed: '#DC2626',
    alertRedBg: '#FEF2F2',
    alertRedBorder: '#FECACA',

    emeraldText: '#047857',
    emeraldBg: '#ECFDF5',
    emeraldBorder: '#A7F3D0',

    amberText: '#92400E',
    amberBg: '#FFFBEB',
    amberBorder: '#FCD34D',
  },
  fonts: {
    sans: Platform.select({
      ios: 'System',
      android: 'sans-serif',
      default: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    }),
    mono: Platform.select({
      ios: 'Menlo',
      android: 'monospace',
      default: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    }),
  },
  radii: {
    panel: 3,
    control: 3,
    badge: 2,
  },
} as const;

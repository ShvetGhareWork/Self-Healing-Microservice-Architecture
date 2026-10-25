/**
 * Hospital EHR Workstation Design Tokens
 * Grounded, dense, and purpose-built clinical system styling tokens.
 * Single source of truth for all surfaces, typography, colors, and radii.
 */

export const ehrTokens = {
  colors: {
    pageBg: "#F3F4F6", // Light gray page background
    panelBg: "#FFFFFF", // White panel background
    border: "#D1D5DB", // 1px solid gray border (neutral-300)
    borderLight: "#E5E7EB", // Thin separator rule (neutral-200)
    borderDark: "#9CA3AF", // Darker border for focus/active
    
    // Typography colors
    textPrimary: "#111827", // Neutral-900 high contrast body
    textSecondary: "#374151", // Neutral-700
    textMuted: "#6B7280", // Neutral-500 labels
    
    // Single Blue Accent (Buttons, Active Tabs, Text Links)
    accentBlue: "#2563EB",
    accentBlueHover: "#1D4ED8",
    accentBlueActive: "#1E40AF",
    
    // Critical Alert Red (UNKNOWN blood group, allergies, urgent flags only)
    alertRed: "#DC2626",
    alertRedBg: "#FEF2F2",
    alertRedBorder: "#FCA5A5",

    // Row highlights
    rowHighlight: "#F9FAFB",
    rowSelected: "#EFF6FF",
  },
  typography: {
    bodySize: "13px",
    labelSize: "11px",
    headerSize: "18px",
    subHeaderSize: "14px",
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    fontMono: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
  },
  radius: {
    max: "3px", // Max 3px radius
  },
  spacing: {
    controlX: "8px",
    controlY: "4px",
    sectionGap: "12px",
    panelPadding: "10px",
  },
} as const;

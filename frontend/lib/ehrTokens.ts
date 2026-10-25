/**
 * Real Hospital EHR Workstation Design Tokens
 * Grounded, dense, and purpose-built clinical workstation tokens.
 */
export const ehrTokens = {
  colors: {
    pageBg: "#F3F4F6",
    panelBg: "#FFFFFF",
    panelBorder: "#D1D5DB",
    subtleBorder: "#E5E7EB",
    headerBg: "#FFFFFF",
    tableHeaderBg: "#F9FAFB",
    rowHoverBg: "#F3F4F6",
    
    // Typography
    textPrimary: "#111827",
    textSecondary: "#4B5563",
    textMuted: "#6B7280",
    
    // Only one single blue accent
    primaryBlue: "#1D4ED8",
    primaryBlueHover: "#1E40AF",
    primaryBlueText: "#1D4ED8",
    
    // Only red for critical alerts (Unknown blood group, allergies, urgent flags)
    alertRed: "#DC2626",
    alertRedText: "#DC2626",
  },
  typography: {
    fontSans: 'var(--font-inter), Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    fontMono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    fontSizeBody: "13px",
    fontSizeHeading: "18px",
    fontSizeSectionHeader: "14px",
    fontSizeSmall: "12px",
    fontSizeMicro: "11px",
    lineHeightTight: "1.3",
    lineHeightNormal: "1.45",
  },
  spacing: {
    sectionGap: "12px",
    panelPadding: "10px 12px",
    tableCellPadding: "6px 10px",
    controlPadding: "5px 10px",
    controlInnerGap: "6px",
  },
  radii: {
    max: "3px",
    control: "2px",
    none: "0px",
  },
  borders: {
    panel: "1px solid #D1D5DB",
    divider: "1px solid #E5E7EB",
    activeTabUnderline: "2px solid #1D4ED8",
  },
  shadows: {
    none: "none",
  },
} as const;

export type EhrTokens = typeof ehrTokens;

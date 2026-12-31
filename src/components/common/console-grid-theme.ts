import { themeQuartz } from "@/lib/ag-grid";

// Colors are driven by the app's CSS custom properties (see index.css), so the
// grid follows the global light/dark theme with a single definition — no
// per-consumer theme switching required.
export const consoleGridTheme = themeQuartz.withParams({
  accentColor: "var(--primary)",
  backgroundColor: "var(--background)",
  borderColor: "var(--border)",
  borderRadius: 0,
  browserColorScheme: "inherit",
  columnBorder: false,
  fontFamily: "var(--app-font-sans)",
  fontSize: 14,
  foregroundColor: "var(--card-foreground)",
  headerBackgroundColor: "var(--background)",
  headerColumnBorder: false,
  headerColumnResizeHandleColor: "transparent",
  headerRowBorder: false,
  headerFontSize: 13,
  headerFontWeight: 400,
  headerTextColor: "var(--muted-foreground)",
  oddRowBackgroundColor: "var(--background)",
  pinnedColumnBorder: false,
  rowBorder: false,
  rowHoverColor: "var(--surface-2)",
  selectedRowBackgroundColor: "var(--primary-wash)",
  spacing: 7,
  wrapperBorder: false,
  wrapperBorderRadius: 0,
});

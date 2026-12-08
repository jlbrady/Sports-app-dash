"use client";

import { alpha, createTheme, type Theme } from "@mui/material/styles";

import type { Shade } from "@/components/home/use-shade";

/**
 * The research lab's MUI theme in the home page's colours (owner, 2026-12-08: the lab "more in
 * line with the updated homepage"). Blue and Navy mirror `components/home/home.module.css`;
 * the tables, chips and toggles of the lab's existing pages take these instead of the site
 * theme. No CSS variables (nested inside the site theme, which has them).
 */
const TOKENS = {
  blue: {
    mode: "light" as const,
    bg: "#edf1f7",
    panel: "#f8fafd",
    cell: "#ffffff",
    line: "#dce4ef",
    accent: "#1d4ed8",
    ink: "#0f172a",
    ink3: "#5b6b82",
    pos: "#15803d",
    neg: "#b91c1c",
    warn: "#b45309"
  },
  navy: {
    mode: "dark" as const,
    bg: "#0c1a33",
    panel: "#11264a",
    cell: "#0e2040",
    line: "#1f3a66",
    accent: "#7cb2ff",
    ink: "#f1f5ff",
    ink3: "#93a6c8",
    pos: "#4ade80",
    neg: "#fb7185",
    warn: "#fbbf24"
  }
};

const cache = new Map<Shade, Theme>();

export function labTheme(shade: Shade): Theme {
  const known = cache.get(shade);
  if (known) return known;
  const t = TOKENS[shade];
  const theme = createTheme({
    palette: {
      mode: t.mode,
      primary: { main: t.accent },
      success: { main: t.pos },
      error: { main: t.neg },
      warning: { main: t.warn },
      info: { main: t.accent },
      background: { default: t.bg, paper: t.panel },
      divider: t.line,
      text: { primary: t.ink, secondary: t.ink3 }
    },
    shape: { borderRadius: 6 },
    typography: {
      fontFamily: "var(--home-display), var(--font-body), system-ui, sans-serif",
      button: { fontWeight: 700, textTransform: "none" },
      overline: { fontSize: "0.7rem", fontWeight: 800, letterSpacing: "0.18em", lineHeight: 1.6 }
    },
    components: {
      MuiPaper: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          root: { backgroundImage: "none", backgroundColor: t.panel, border: `1px solid ${t.line}`, boxShadow: "none" }
        }
      },
      MuiChip: {
        styleOverrides: {
          root: { borderRadius: 4, fontWeight: 700 },
          sizeSmall: { fontSize: "0.72rem", height: 22 },
          label: { paddingInline: 8 }
        }
      },
      MuiToggleButton: {
        styleOverrides: {
          root: {
            borderColor: t.line,
            borderRadius: 3,
            color: t.ink3,
            fontWeight: 700,
            paddingInline: 14,
            textTransform: "none",
            "&.Mui-selected, &.Mui-selected:hover": { backgroundColor: t.accent, color: t.mode === "dark" ? t.bg : "#ffffff" }
          }
        }
      },
      MuiTableCell: {
        styleOverrides: {
          root: { borderBottomColor: t.line, fontVariantNumeric: "tabular-nums" },
          head: { color: t.ink3, fontSize: "0.72rem", fontWeight: 800, letterSpacing: "0.08em", whiteSpace: "nowrap" }
        }
      },
      MuiLinearProgress: {
        styleOverrides: { root: { backgroundColor: alpha(t.ink, 0.08), borderRadius: 999, height: 8 } }
      },
      MuiDivider: { styleOverrides: { root: { borderColor: t.line } } },
      MuiAlert: { styleOverrides: { root: { borderRadius: 6 } } }
    }
  });
  cache.set(shade, theme);
  return theme;
}

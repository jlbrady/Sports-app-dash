import { Box } from "@mui/material";

import type { CheckStatus } from "@/lib/system/types";
import { STATUS_META } from "@/lib/system/view";

/** A coloured dot with an accessible label; the label is the status word, never colour alone. */
export function StatusDot({ status, size = 10 }: { status: CheckStatus; size?: number }) {
  const meta = STATUS_META[status];
  return (
    <Box
      aria-label={meta.label}
      component="span"
      role="img"
      sx={{
        backgroundColor: meta.color,
        borderRadius: "50%",
        boxShadow: status === "critical" ? `0 0 0 3px ${meta.bg}` : "none",
        display: "inline-block",
        flexShrink: 0,
        height: size,
        width: size
      }}
    />
  );
}

export function StatusPill({ status, label }: { status: CheckStatus; label?: string }) {
  const meta = STATUS_META[status];
  return (
    <Box
      component="span"
      sx={{
        alignItems: "center",
        backgroundColor: meta.bg,
        borderRadius: 999,
        color: meta.fg,
        display: "inline-flex",
        fontSize: "0.75rem",
        fontWeight: 600,
        gap: 0.75,
        lineHeight: 1,
        px: 1.1,
        py: 0.55,
        whiteSpace: "nowrap"
      }}
    >
      <StatusDot size={8} status={status} />
      {label ?? meta.label}
    </Box>
  );
}

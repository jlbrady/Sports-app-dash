import { Box, Paper, Typography } from "@mui/material";
import type { ReactNode } from "react";

export interface Kpi {
  label: string;
  value: string;
  detail: string;
  tone?: "default" | "positive" | "negative" | "warning";
  icon?: ReactNode;
  /** "estimate" values are model expectations, visually distinct from realized results. */
  kind?: "estimate" | "realized";
}

const toneColour: Record<NonNullable<Kpi["tone"]>, string> = {
  default: "text.primary",
  positive: "success.main",
  negative: "error.main",
  warning: "warning.main"
};

export function KpiRow({ items }: { items: Kpi[] }) {
  return (
    <Paper
      sx={{
        bgcolor: "divider",
        display: "grid",
        // 1px gaps over the divider colour draw clean grid lines at every breakpoint.
        gap: "1px",
        gridTemplateColumns: {
          xs: "repeat(2, minmax(0, 1fr))",
          md: `repeat(${Math.min(items.length, 3)}, minmax(0, 1fr))`,
          lg: `repeat(${items.length}, minmax(0, 1fr))`
        },
        overflow: "hidden"
      }}
    >
      {items.map((item, index) => (
        <Box
          key={item.label}
          sx={{
            bgcolor: "background.paper",
            // An odd last cell spans the row instead of leaving an empty hole.
            gridColumn: {
              xs: items.length % 2 === 1 && index === items.length - 1 ? "1 / -1" : "auto",
              md: items.length > 3 && items.length % 3 !== 0 && index === items.length - 1 ? "auto / -1" : "auto",
              lg: "auto"
            },
            minWidth: 0,
            px: { xs: 1.75, md: 2.25 },
            py: 1.75
          }}
        >
          <Typography
            color="text.secondary"
            sx={{ display: "block", lineHeight: 1.4 }}
            variant="overline"
          >
            {item.label}
            {item.kind === "estimate" ? " · est." : ""}
          </Typography>
          <Typography
            sx={{
              color: toneColour[item.tone ?? "default"],
              fontSize: { xs: "1.25rem", md: "1.5rem" },
              fontStyle: item.kind === "estimate" ? "italic" : "normal",
              fontWeight: 600,
              lineHeight: 1.3,
              mt: 0.25
            }}
          >
            {item.value}
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }} variant="caption">
            {item.detail}
          </Typography>
        </Box>
      ))}
    </Paper>
  );
}

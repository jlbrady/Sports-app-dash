import { Box, Paper, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import type { ReactNode } from "react";

export interface Kpi {
  label: string;
  value: string;
  detail: string;
  tone?: "default" | "positive" | "negative" | "warning";
  icon?: ReactNode;
}

const toneColour: Record<NonNullable<Kpi["tone"]>, string> = {
  default: "#232c38",
  positive: "#58ab84",
  negative: "#d98a94",
  warning: "#dda45c"
};

export function KpiRow({ items }: { items: Kpi[] }) {
  return (
    <Box
      sx={{
        display: "grid",
        gap: 2,
        gridTemplateColumns: {
          xs: "1fr",
          sm: "repeat(2, minmax(0, 1fr))",
          md: "repeat(3, minmax(0, 1fr))",
          lg: "repeat(auto-fit, minmax(200px, 1fr))"
        }
      }}
    >
      {items.map((item) => (
        <Paper
          key={item.label}
          sx={{ backgroundColor: alpha("#3a4a60", 0.04), borderRadius: "16px", p: 2 }}
          variant="outlined"
        >
          <Stack alignItems="center" direction="row" justifyContent="space-between">
            <Typography color="text.secondary" variant="overline">
              {item.label}
            </Typography>
            {item.icon ? (
              <Box sx={{ color: "primary.main", display: "grid", placeItems: "center" }}>{item.icon}</Box>
            ) : null}
          </Stack>
          <Typography
            sx={{
              color: toneColour[item.tone ?? "default"],
              fontFamily: "var(--font-mono)",
              mt: 1.4
            }}
            variant="h4"
          >
            {item.value}
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 1 }} variant="body2">
            {item.detail}
          </Typography>
        </Paper>
      ))}
    </Box>
  );
}

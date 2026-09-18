import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import ReportProblemRoundedIcon from "@mui/icons-material/ReportProblemRounded";
import { Box, Chip, Divider, Paper, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import type { ReactNode } from "react";

import type { SourceHealth, SourceHealthStatus } from "@/lib/sports/types";

const statusCopy: Record<SourceHealthStatus, { label: string; tone: string; icon: ReactNode }> = {
  ok: {
    label: "Healthy",
    tone: "#58ab84",
    icon: <CheckCircleRoundedIcon fontSize="inherit" />
  },
  degraded: {
    label: "Degraded",
    tone: "#dda45c",
    icon: <ReportProblemRoundedIcon fontSize="inherit" />
  },
  error: {
    label: "Unavailable",
    tone: "#d98a94",
    icon: <ErrorOutlineRoundedIcon fontSize="inherit" />
  }
};

/**
 * Honest per-provider health: separates "provider is broken" from "nothing scheduled right now"
 * using the parsed record count each adapter reports.
 */
export function SourceHealthPanel({ health }: { health: SourceHealth[] }) {
  const degraded = health.filter((source) => source.status !== "ok").length;

  return (
    <Paper sx={{ borderRadius: "20px", p: 2.25 }}>
      <Typography color="text.secondary" variant="overline">
        Provider health
      </Typography>
      <Typography sx={{ mt: 0.4 }} variant="h6">
        {degraded === 0
          ? "Every upstream source is reporting"
          : `${degraded} source${degraded === 1 ? "" : "s"} need attention`}
      </Typography>
      <Typography color="text.secondary" sx={{ mt: 0.75 }} variant="body2">
        Parsed records are counted before the seven-day watch window, so a provider that simply has
        nothing scheduled shows as healthy rather than broken.
      </Typography>

      <Stack divider={<Divider />} spacing={0} sx={{ mt: 1.5 }}>
        {health.map((source) => {
          const copy = statusCopy[source.status];

          return (
            <Stack
              alignItems="flex-start"
              direction="row"
              justifyContent="space-between"
              key={source.source}
              spacing={1.5}
              sx={{ py: 1.25 }}
            >
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontFamily: "var(--font-mono)", textTransform: "uppercase" }} variant="subtitle2">
                  {source.source}
                </Typography>
                <Typography color="text.secondary" variant="body2">
                  {source.parsedCount} parsed · {source.candidateCount} in window
                  {source.stale ? " · serving cached" : ""}
                </Typography>
                {source.error ? (
                  <Typography color="text.secondary" sx={{ mt: 0.4 }} variant="caption">
                    {source.error}
                  </Typography>
                ) : null}
              </Box>
              <Chip
                icon={copy.icon as React.ReactElement}
                label={copy.label}
                size="small"
                sx={{
                  alignSelf: "flex-start",
                  backgroundColor: alpha(copy.tone, 0.16),
                  borderColor: alpha(copy.tone, 0.36),
                  color: "#232c38",
                  "& .MuiChip-icon": { color: copy.tone }
                }}
                variant="outlined"
              />
            </Stack>
          );
        })}
      </Stack>
    </Paper>
  );
}

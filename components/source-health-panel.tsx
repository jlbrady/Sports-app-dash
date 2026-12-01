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
    tone: "#1f7a4d",
    icon: <CheckCircleRoundedIcon fontSize="inherit" />
  },
  degraded: {
    label: "Degraded",
    tone: "#a86512",
    icon: <ReportProblemRoundedIcon fontSize="inherit" />
  },
  error: {
    label: "Unavailable",
    tone: "#b3363a",
    icon: <ErrorOutlineRoundedIcon fontSize="inherit" />
  }
};

/**
 * Honest per-provider health: separates "provider is broken" from "nothing scheduled right now"
 * using the parsed record count each adapter reports.
 */
/** A feed that parsed nothing and reported no error simply has no games listed (off-season). */
export function isIdleSource(source: SourceHealth) {
  return source.status === "degraded" && !source.error && !source.stale && source.parsedCount === 0;
}

const idleCopy = { label: "No games listed", tone: "#5f6b7a", icon: <CheckCircleRoundedIcon fontSize="inherit" /> };

export function SourceHealthPanel({ health }: { health: SourceHealth[] }) {
  const degraded = health.filter((source) => source.status !== "ok" && !isIdleSource(source)).length;

  return (
    <Paper sx={{ borderRadius: "8px", p: 2.25 }}>
      <Typography color="text.secondary" variant="overline">
        Provider health
      </Typography>
      <Typography sx={{ mt: 0.4 }} variant="h6">
        {degraded === 0
          ? "Every upstream source is reporting"
          : `${degraded} source${degraded === 1 ? " needs" : "s need"} attention`}
      </Typography>
      <Typography color="text.secondary" sx={{ mt: 0.75 }} variant="body2">
        Parsed records are counted before the seven-day watch window, so a provider that simply has
        nothing scheduled shows as healthy rather than broken.
      </Typography>

      <Stack divider={<Divider />} spacing={0} sx={{ mt: 1.5 }}>
        {health.map((source) => {
          const copy = isIdleSource(source) ? idleCopy : statusCopy[source.status];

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
                  color: "#1b2533",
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

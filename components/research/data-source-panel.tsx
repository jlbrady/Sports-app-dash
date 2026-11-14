import ScienceRoundedIcon from "@mui/icons-material/ScienceRounded";
import SensorsRoundedIcon from "@mui/icons-material/SensorsRounded";
import { Alert, Chip, Divider, Paper, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";

import { formatEtDateTime } from "@/lib/research/adapter";
import type { HealthView, ResearchDataSource } from "@/lib/research/types";

/**
 * Always-visible provenance panel. The dashboard must never imply that synthetic fixture data is
 * live, so this states the source, the environment and any API failure in plain language.
 */
export function DataSourcePanel({
  source,
  baseUrl,
  generatedAt,
  error,
  health
}: {
  source: ResearchDataSource;
  baseUrl: string | null;
  generatedAt: string;
  error: string | null;
  health: HealthView | null;
}) {
  const fixturesOnly = source === "fixtures";
  const unavailable = source === "unavailable";
  const host = baseUrl ? safeHost(baseUrl) : null;
  const sourceLabel = fixturesOnly
    ? "Synthetic fixtures"
    : unavailable
      ? "API unavailable"
      : "Python API";

  return (
    <Paper sx={{ borderRadius: "20px", p: 2.25 }}>
      <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1 }}>
        <Chip
          color={fixturesOnly ? "warning" : unavailable ? "error" : "primary"}
          icon={fixturesOnly ? <ScienceRoundedIcon /> : <SensorsRoundedIcon />}
          label={sourceLabel}
        />
        <Chip
          label={health ? health.environmentLabel : fixturesOnly ? "Deterministic demo data" : "Live environment"}
          variant="outlined"
        />
        <Chip label={host ?? "RESEARCH_API_BASE_URL not set"} variant="outlined" />
      </Stack>

      <Typography sx={{ mt: 1.5 }} variant="h6">
        Data source
      </Typography>
      <Typography color="text.secondary" sx={{ mt: 0.75, lineHeight: 1.7 }} variant="body2">
        {fixturesOnly
          ? "This section is running on deterministic synthetic fixtures that mirror the backend contract exactly. No quantitative value here is live or tradeable."
          : unavailable
            ? "Operational data is unavailable because no reachable backend was configured."
            : "This section is reading the Python research backend over its read-only v1 API."}
      </Typography>

      {error ? (
        <Alert severity="warning" sx={{ mt: 1.5 }} variant="outlined">
          {error}
          {fixturesOnly ? " — showing synthetic fixtures instead." : " — no live state is implied."}
        </Alert>
      ) : null}

      <Divider sx={{ my: 1.75 }} />

      <Stack spacing={0.75}>
        <Stack direction="row" justifyContent="space-between">
          <Typography color="text.secondary" variant="caption">
            Fetched
          </Typography>
          <Typography sx={{ fontFamily: "var(--font-mono)" }} variant="caption">
            {formatEtDateTime(generatedAt)}
          </Typography>
        </Stack>
        {health ? (
          <Stack direction="row" justifyContent="space-between">
            <Typography color="text.secondary" variant="caption">
              Backend status
            </Typography>
            <Typography sx={{ fontFamily: "var(--font-mono)" }} variant="caption">
              {health.statusLabel} · schema {health.schemaVersion}
            </Typography>
          </Stack>
        ) : null}
        {health?.lastIngest.map((entry) => (
          <Stack direction="row" justifyContent="space-between" key={entry.source}>
            <Typography color="text.secondary" variant="caption">
              Last ingest · {entry.source}
            </Typography>
            <Typography sx={{ fontFamily: "var(--font-mono)" }} variant="caption">
              {entry.atEt}
            </Typography>
          </Stack>
        ))}
      </Stack>

      <Typography
        sx={{
          backgroundColor: alpha("#6a9ee8", 0.08),
          border: `1px solid ${alpha("#6a9ee8", 0.18)}`,
          borderRadius: "12px",
          lineHeight: 1.6,
          mt: 1.75,
          p: 1.25
        }}
        variant="caption"
      >
        Fields the backend does not yet expose are requested in docs/API_CONTRACT_REQUESTS.md rather
        than invented here. See docs/INTEGRATION_STATUS.md for convergence status.
      </Typography>
    </Paper>
  );
}

function safeHost(value: string) {
  try {
    return new URL(value).host;
  } catch {
    return value;
  }
}

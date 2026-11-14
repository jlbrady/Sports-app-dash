import { Alert, Chip, Paper, Stack, Typography } from "@mui/material";
import { formatEtDateTime } from "@/lib/research/adapter";
import type { HealthView, ResearchDataSource } from "@/lib/research/types";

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
  const fixtures = source === "fixtures";
  const unavailable = source === "unavailable";

  return (
    <Paper
      component="details"
      sx={{
        borderRadius: 2,
        minWidth: 0,
        overflowWrap: "anywhere",
        p: 1.5,
        "& > summary": { cursor: "pointer" },
        "&[open] > summary": { mb: 1.25 }
      }}
      variant="outlined"
    >
      <Stack
        component="summary"
        direction="row"
        useFlexGap
        sx={{ alignItems: "center", gap: 1, flexWrap: "wrap" }}
      >
        <Typography sx={{ flex: "1 1 190px", fontWeight: 600 }} variant="body2">
          Data source and freshness
        </Typography>
        <Chip
          color={fixtures ? "warning" : unavailable ? "error" : "primary"}
          label={fixtures ? "Synthetic fixtures" : unavailable ? "Data unavailable" : "Live API"}
          size="small"
        />
        <Typography color="text.secondary" variant="caption">
          Fetched {formatEtDateTime(generatedAt)}
        </Typography>
      </Stack>

      <Typography color="text.secondary" variant="body2">
        {health?.environmentLabel ?? (fixtures ? "Synthetic demo data" : "Environment unconfirmed")}
      </Typography>
      <Typography color="text.secondary" sx={{ display: "block", mt: 0.75 }} variant="caption">
        {baseUrl ?? "No research API configured"}
      </Typography>
      {health ? (
        <Typography color="text.secondary" sx={{ display: "block" }} variant="caption">
          Backend {health.statusLabel} · schema {health.schemaVersion}
        </Typography>
      ) : null}
      {health?.lastIngest.map((entry) => (
        <Typography color="text.secondary" key={entry.source} sx={{ display: "block" }} variant="caption">
          Last ingest · {entry.source}: {entry.atEt}
        </Typography>
      ))}
      {fixtures ? (
        <Alert severity="warning" sx={{ mt: 1 }}>
          Synthetic demo data. These are not live opportunities or results.
        </Alert>
      ) : null}
      {error ? (
        <Alert severity="warning" sx={{ mt: 1 }}>
          {error}
        </Alert>
      ) : null}
    </Paper>
  );
}

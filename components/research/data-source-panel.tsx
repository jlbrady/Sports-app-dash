import { Alert, Box, Chip, Stack, Typography } from "@mui/material";
import { formatEtDateTime } from "@/lib/research/adapter";
import type { HealthView, ResearchDataSource } from "@/lib/research/types";

export function DataSourcePanel({ source, baseUrl, generatedAt, error, health }: {
  source: ResearchDataSource;
  baseUrl: string | null;
  generatedAt: string;
  error: string | null;
  health: HealthView | null;
}) {
  const fixtures = source === "fixtures";
  const unavailable = source === "unavailable";
  return (
    <Box sx={{ minWidth: 0 }}>
      <Stack direction="row" useFlexGap sx={{ alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
        <Chip size="small" color={fixtures ? "warning" : unavailable ? "error" : "primary"}
          label={fixtures ? "Synthetic fixtures" : unavailable ? "Data unavailable" : "Python API"} />
        <Typography variant="body2" color="text.secondary">
          {health?.environmentLabel ?? (fixtures ? "Demo data" : "Environment unconfirmed")}
          {" · "}Fetched {formatEtDateTime(generatedAt)}
        </Typography>
        <Box component="details" sx={{ fontSize: "0.8rem", overflowWrap: "anywhere", "& summary": { cursor: "pointer" } }}>
          <summary>Source details</summary>
          <Typography variant="caption" component="p">{baseUrl ?? "No backend configured"}</Typography>
          {health ? <Typography variant="caption" component="p">{health.statusLabel} · schema {health.schemaVersion}</Typography> : null}
          {health?.lastIngest.map((entry) => <Typography key={entry.source} variant="caption" component="p">Last ingest · {entry.source}: {entry.atEt}</Typography>)}
        </Box>
      </Stack>
      {fixtures ? <Alert severity="warning" sx={{ mt: 1 }}>Synthetic demo data. These are not live opportunities or results.</Alert> : null}
      {error ? <Alert severity="warning" sx={{ mt: 1 }}>{error}</Alert> : null}
    </Box>
  );
}

"use client";

import { Alert, Box, Stack, Typography } from "@mui/material";
import { useEffect, useState } from "react";

import type { HealthDto, ResearchDataSource } from "@/lib/research/types";

function ago(iso: string | null | undefined, now: number) {
  if (!iso) {
    return null;
  }

  const seconds = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));

  if (seconds < 60) {
    return `${seconds}s ago`;
  }

  if (seconds < 3600) {
    return `${Math.floor(seconds / 60)}m ago`;
  }

  return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m ago`;
}

const DOT: Record<ResearchDataSource, string> = {
  "python-api": "#1f7a4d",
  stale: "#a86512",
  unavailable: "#b3363a"
};

const LABEL: Record<ResearchDataSource, string> = {
  "python-api": "Live",
  stale: "Stale",
  unavailable: "Unavailable"
};

/**
 * Freshness of the data on the page. `fetchedAt` comes from the server render, so after each
 * background refresh the "updated" age resets without a reload; the label ticks every second.
 */
export function LiveStatus({
  source,
  fetchedAt,
  marketDataAt,
  error,
  health
}: {
  source: ResearchDataSource;
  fetchedAt: string | null;
  /** Latest provider ingest recorded by the backend (when the runner last stored data). */
  marketDataAt?: string | null;
  error?: string | null;
  /** Backend health: "degraded" means the API answers but its data stopped advancing. */
  health?: HealthDto | null;
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, []);

  const updated = ago(fetchedAt, now);
  const market = ago(marketDataAt, now);
  // A responsive API over data that stopped advancing is not "Live" (bug hunt M8).
  const degraded = source === "python-api" && health?.status === "degraded";
  const reasons = health?.degraded_reasons?.length
    ? health.degraded_reasons.join("; ")
    : "the backend reports degraded health";

  return (
    <Stack spacing={1}>
      <Stack
        alignItems="center"
        direction="row"
        useFlexGap
        sx={{ color: "text.secondary", columnGap: 2, flexWrap: "wrap", rowGap: 0.5 }}
      >
        <Stack alignItems="center" direction="row" spacing={0.75}>
          <Box
            aria-hidden
            sx={{ bgcolor: degraded ? DOT.stale : DOT[source], borderRadius: "50%", height: 8, width: 8 }}
          />
          <Typography sx={{ color: "text.primary", fontWeight: 600 }} variant="body2">
            {degraded ? "Data not advancing" : LABEL[source]}
          </Typography>
        </Stack>
        <Typography suppressHydrationWarning variant="body2">
          {updated ? `Updated ${updated}` : "Never loaded"}
        </Typography>
        {market ? (
          <Typography suppressHydrationWarning variant="body2">
            Market data {market}
          </Typography>
        ) : null}
        <Typography variant="body2">Refreshes every 30 s</Typography>
      </Stack>
      {degraded ? (
        <Alert severity="warning" variant="outlined">
          The research API responds, but its data is not current: {reasons}.
        </Alert>
      ) : null}
      {source !== "python-api" ? (
        <Alert severity={source === "stale" ? "warning" : "error"} variant="outlined">
          {source === "stale"
            ? `The research API did not respond; showing the last data received (${updated ?? "unknown"}).`
            : "The research API is unavailable and no earlier data is held. Nothing is shown rather than placeholder data."}
          {error ? (
            <Typography color="text.secondary" component="span" sx={{ display: "block" }} variant="caption">
              {error}
            </Typography>
          ) : null}
        </Alert>
      ) : null}
    </Stack>
  );
}

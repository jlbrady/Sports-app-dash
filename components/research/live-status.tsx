"use client";

import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Collapse,
  IconButton,
  Stack,
  Tooltip,
  Typography
} from "@mui/material";
import { useState } from "react";

import { useResearchRefresh } from "@/components/research/research-auto-refresh";
import {
  ageMs,
  formatAgo,
  pageFreshness,
  type PageState,
  type SourceStatus
} from "@/lib/research/freshness";
import type { HealthDto } from "@/lib/research/types";
import { useNow } from "@/lib/research/use-now";

const PILL: Record<PageState, { label: string; dot: string; bg: string; fg: string }> = {
  live: { label: "Live", dot: "#1f7a4d", bg: "rgba(31, 122, 77, 0.1)", fg: "#14553a" },
  delayed: { label: "Delayed", dot: "#a86512", bg: "rgba(168, 101, 18, 0.12)", fg: "#7a4708" },
  offline: { label: "Offline", dot: "#b3363a", bg: "rgba(179, 54, 58, 0.1)", fg: "#8a2226" }
};

/**
 * One status pill for the page, driven by its oldest source (not just the first request):
 * Live (every source under 2 minutes old and health ok), Delayed (anything older, a failed
 * refresh showing its last good copy, or degraded health) or Offline (no source reachable).
 * Details list each source's age and why it is late. The page refreshes itself every 30 s;
 * the spinner shows while a refresh renders, and the button refreshes now.
 */
export function LiveStatus({
  sources,
  marketDataAt,
  health
}: {
  /** Every API read the page shows, each with a label for the details. */
  sources: SourceStatus[];
  /** Latest provider ingest recorded by the backend (when the runner last stored data). */
  marketDataAt?: string | null;
  /** Backend health: "degraded" means the API answers but its data stopped advancing. */
  health?: HealthDto | null;
}) {
  const now = useNow(1_000);
  const { pending, nextAt, refresh } = useResearchRefresh();
  const [open, setOpen] = useState(false);
  const freshness = pageFreshness(sources, health, now);
  const pill = PILL[freshness.state];
  const updated = formatAgo(freshness.oldestAgeMs);
  const market = formatAgo(ageMs(marketDataAt, now));
  const nextInSeconds = Math.max(0, Math.ceil((nextAt - now) / 1000));
  const lateSources = freshness.details.filter((detail) => detail.delayed);

  return (
    <Stack spacing={1}>
      <Stack
        alignItems="center"
        direction="row"
        useFlexGap
        sx={{ color: "text.secondary", columnGap: 2, flexWrap: "wrap", rowGap: 0.75 }}
      >
        <Tooltip
          title={
            lateSources.length
              ? lateSources.map((detail) => `${capitalize(detail.label)}: ${detail.age}`).join(" · ")
              : "Every source loaded within the last 2 minutes"
          }
        >
          <Box
            aria-label={`Data status: ${pill.label}`}
            role="status"
            sx={{
              alignItems: "center",
              bgcolor: pill.bg,
              borderRadius: 999,
              color: pill.fg,
              display: "inline-flex",
              gap: 0.75,
              px: 1.25,
              py: 0.25
            }}
          >
            <Box aria-hidden sx={{ bgcolor: pill.dot, borderRadius: "50%", height: 8, width: 8 }} />
            <Typography component="span" sx={{ fontWeight: 600 }} variant="body2">
              {pill.label}
            </Typography>
            {freshness.headline ? (
              <Typography component="span" suppressHydrationWarning variant="body2">
                · {freshness.headline}
              </Typography>
            ) : null}
          </Box>
        </Tooltip>
        <Typography suppressHydrationWarning variant="body2">
          {updated ? `Updated ${updated}` : "Never loaded"}
        </Typography>
        {market ? (
          <Typography suppressHydrationWarning variant="body2">
            Market data {market}
          </Typography>
        ) : null}
        <Stack alignItems="center" direction="row" spacing={0.75}>
          {pending ? <CircularProgress aria-label="Refreshing" size={14} thickness={5} /> : null}
          <Typography suppressHydrationWarning variant="body2">
            {pending ? "Refreshing…" : `Refreshes every 30 s · next in ${nextInSeconds} s`}
          </Typography>
          <Tooltip title="Refresh now">
            <span>
              <IconButton aria-label="Refresh now" disabled={pending} onClick={refresh} size="small">
                <RefreshRoundedIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        </Stack>
        {freshness.state !== "live" ? (
          <Button onClick={() => setOpen((value) => !value)} size="small" sx={{ minWidth: 0, px: 0.5 }}>
            {open ? "Hide details" : "Details"}
          </Button>
        ) : null}
      </Stack>
      <Collapse in={open && freshness.state !== "live"}>
        <Box
          component="ul"
          sx={{ color: "text.secondary", fontSize: "0.8125rem", m: 0, pl: 2.5, "& li": { mb: 0.5 } }}
        >
          {freshness.details.map((detail) => (
            // Ages tick every second: the server and the first client render can differ by one.
            <li key={detail.label} suppressHydrationWarning>
              <Box component="span" sx={{ color: "text.primary", fontWeight: 600 }}>
                {capitalize(detail.label)}
              </Box>
              : {detail.age}
              {detail.note ? ` (${detail.note})` : ""}
              {detail.technical ? (
                <Box component="span" sx={{ display: "block", fontFamily: "monospace", fontSize: "0.75rem" }}>
                  {detail.technical}
                </Box>
              ) : null}
            </li>
          ))}
          {freshness.degradedReasons.map((reason) => (
            <li key={reason}>
              <Box component="span" sx={{ color: "text.primary", fontWeight: 600 }}>
                Backend
              </Box>
              : Market data isn&apos;t updating ({reason})
            </li>
          ))}
        </Box>
      </Collapse>
      {freshness.state === "offline" ? (
        <Alert severity="error" variant="outlined">
          {freshness.headline}. No earlier data is held, so nothing is shown rather than placeholder
          data. Retrying automatically.
        </Alert>
      ) : null}
    </Stack>
  );
}

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

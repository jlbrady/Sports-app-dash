"use client";

import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import { CircularProgress, IconButton, Stack, Tooltip, Typography } from "@mui/material";

import { useResearchRefresh } from "@/components/research/research-auto-refresh";
import { ageMs, formatAgo } from "@/lib/research/freshness";
import { useNow } from "@/lib/research/use-now";

/** "Checked 12s ago · next in 18s" with a refresh button; the page re-renders every 30 s. */
export function SystemRefresh({ checkedAt }: { checkedAt: string }) {
  const now = useNow(1_000);
  const { pending, nextAt, refresh } = useResearchRefresh();
  const next = Math.max(0, Math.ceil((nextAt - now) / 1000));

  return (
    <Stack direction="row" sx={{ alignItems: "center", color: "text.secondary", gap: 1 }}>
      <Typography suppressHydrationWarning variant="body2">
        Checked {formatAgo(ageMs(checkedAt, now)) ?? "—"}
        {pending ? " · refreshing…" : ` · next in ${next}s`}
      </Typography>
      <Tooltip title="Check now">
        <span>
          <IconButton aria-label="Check now" disabled={pending} onClick={refresh} size="small">
            {pending ? <CircularProgress size={16} /> : <RefreshRoundedIcon fontSize="small" />}
          </IconButton>
        </span>
      </Tooltip>
    </Stack>
  );
}

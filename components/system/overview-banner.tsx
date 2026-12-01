import { Box, Paper, Stack, Typography } from "@mui/material";

import { StatusDot, StatusPill } from "@/components/system/status";
import type { CheckStatus } from "@/lib/system/types";
import { STATUS_META, type SystemOverview } from "@/lib/system/view";

const ORDER: CheckStatus[] = ["critical", "warn", "unknown", "ok"];

/** The answer first: is everything healthy, and if not, what needs attention. */
export function OverviewBanner({ overview }: { overview: SystemOverview }) {
  const meta = STATUS_META[overview.status];
  const shown = overview.attention.slice(0, 8);

  return (
    <Paper
      component="section"
      aria-label="Overall system status"
      sx={{ borderLeft: `6px solid ${meta.color}`, minWidth: 0, overflow: "hidden", p: { xs: 2, md: 2.5 } }}
    >
      <Stack
        direction={{ xs: "column", sm: "row" }}
        sx={{ alignItems: { sm: "center" }, gap: 1.5, justifyContent: "space-between" }}
      >
        <Stack direction="row" sx={{ alignItems: "center", gap: 1.25 }}>
          <StatusDot size={16} status={overview.status} />
          <Typography component="h2" sx={{ fontWeight: 700, fontSize: { xs: "1.15rem", md: "1.3rem" } }}>
            {meta.headline}
          </Typography>
        </Stack>
        <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 0.75 }}>
          {ORDER.filter((s) => overview.counts[s] > 0).map((s) => (
            <StatusPill key={s} label={`${overview.counts[s]} ${STATUS_META[s].label.toLowerCase()}`} status={s} />
          ))}
        </Stack>
      </Stack>

      {shown.length > 0 ? (
        <Box component="ul" sx={{ listStyle: "none", m: 0, mt: 1.75, p: 0, display: "grid", gap: 0.9 }}>
          {shown.map((c) => (
            <Box component="li" key={c.id} sx={{ display: "flex", gap: 1.25, alignItems: "baseline", minWidth: 0 }}>
              <Box sx={{ position: "relative", top: 1 }}>
                <StatusDot size={9} status={c.status} />
              </Box>
              <Typography sx={{ minWidth: 0, overflowWrap: "anywhere" }} variant="body2">
                <Box component="span" sx={{ fontWeight: 600 }}>
                  {c.group} · {c.label}:
                </Box>{" "}
                {c.summary}
                {c.detail ? (
                  <Box component="span" sx={{ color: "text.secondary" }}>
                    {" "}
                    — {c.detail}
                  </Box>
                ) : null}
              </Typography>
            </Box>
          ))}
          {overview.attention.length > shown.length ? (
            <Typography color="text.secondary" component="li" variant="caption">
              +{overview.attention.length - shown.length} more below
            </Typography>
          ) : null}
        </Box>
      ) : (
        <Typography color="text.secondary" sx={{ mt: 1 }} variant="body2">
          {overview.checks.length} checks across the server, storage, data pipeline, request budget, API and website
          all pass.
        </Typography>
      )}
    </Paper>
  );
}

import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import { Box, Paper, Stack, Typography } from "@mui/material";
import Link from "next/link";

import { StatusDot } from "@/components/system/status";
import type { SystemCheckDto } from "@/lib/system/types";
import { STATUS_META, buildOverview } from "@/lib/system/view";

/**
 * One line of system health for a research page, linking to the full System page. Shows the
 * worst problems by name so a degraded server is visible without leaving the page.
 */
export function SystemSummaryCard({ checks, error, zone }: { checks: SystemCheckDto[] | null; error: string | null; zone?: string }) {
  const overview = buildOverview(
    checks ?? [
      {
        id: "system_health_endpoint",
        group: "API",
        label: "System health",
        status: "unknown",
        summary: "Report unavailable",
        detail: error
      }
    ],
    [],
    zone
  );
  const meta = STATUS_META[overview.status];
  const issues = overview.attention.slice(0, 3);

  return (
    <Paper component="section" aria-label="System health" sx={{ borderLeft: `4px solid ${meta.color}`, minWidth: 0, px: 2.5, py: 1.75 }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        sx={{ alignItems: { sm: "center" }, gap: 1.25, justifyContent: "space-between" }}
      >
        <Stack direction="row" sx={{ alignItems: "center", gap: 1.1, minWidth: 0 }}>
          <StatusDot status={overview.status} />
          <Typography sx={{ fontWeight: 600 }}>
            System: {meta.headline.toLowerCase()}
          </Typography>
          <Typography color="text.secondary" variant="body2">
            {overview.attention.length
              ? `${overview.attention.length} of ${overview.checks.length} checks need attention`
              : `${overview.checks.length} checks pass`}
          </Typography>
        </Stack>
        {/* A plain Link: a server component cannot hand next/link to MUI's `component` prop. */}
        <Link
          href="/system"
          style={{
            alignItems: "center",
            color: "#2f5b9a",
            display: "inline-flex",
            fontSize: "0.875rem",
            fontWeight: 600,
            gap: 4,
            textDecoration: "none"
          }}
        >
          Server, storage, pipeline and budget <ArrowForwardRoundedIcon fontSize="inherit" />
        </Link>
      </Stack>
      {issues.length ? (
        <Box component="ul" sx={{ listStyle: "none", m: 0, mt: 1, p: 0, display: "grid", gap: 0.4 }}>
          {issues.map((c) => (
            <Typography color={STATUS_META[c.status].fg} component="li" key={c.id} sx={{ overflowWrap: "anywhere" }} variant="body2">
              {c.group} · {c.label}: {c.summary}
            </Typography>
          ))}
        </Box>
      ) : null}
    </Paper>
  );
}

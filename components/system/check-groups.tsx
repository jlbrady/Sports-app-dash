import { Box, Paper, Stack, Typography } from "@mui/material";

import { StatusDot, StatusPill } from "@/components/system/status";
import type { SystemOverview } from "@/lib/system/view";

/**
 * Every check, grouped in the order data flows. A group with a problem starts open; healthy
 * groups start collapsed to their one-line summary (native <details>: no client script).
 */
export function CheckGroups({ overview }: { overview: SystemOverview }) {
  return (
    <Stack component="section" aria-label="All checks" spacing={1.25}>
      <Typography component="h2" sx={{ fontWeight: 600 }} variant="subtitle1">
        All checks
      </Typography>
      {overview.groups.map((group) => {
        const problems = group.checks.filter((c) => c.status !== "ok").length;
        return (
          <Paper
            component="details"
            key={group.name}
            open={group.status !== "ok" ? true : undefined}
            sx={{
              minWidth: 0,
              overflow: "hidden",
              "& > summary": { cursor: "pointer", listStyle: "none" },
              "& > summary::-webkit-details-marker": { display: "none" },
              "&[open] > summary": { borderBottom: 1, borderColor: "divider" }
            }}
          >
            <Box component="summary" sx={{ px: { xs: 2, md: 2.5 }, py: 1.5 }}>
              <Stack direction="row" sx={{ alignItems: "center", gap: 1.25, justifyContent: "space-between" }}>
                <Stack direction="row" sx={{ alignItems: "center", gap: 1.1 }}>
                  <StatusDot status={group.status} />
                  <Typography sx={{ fontWeight: 600 }}>{group.name}</Typography>
                </Stack>
                <Typography color="text.secondary" variant="body2">
                  {problems
                    ? `${problems} of ${group.checks.length} need attention`
                    : `${group.checks.length} checks pass`}
                </Typography>
              </Stack>
            </Box>
            <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
              {group.checks.map((c, index) => (
                <Box
                  component="li"
                  key={c.id}
                  sx={{
                    borderTop: index ? 1 : 0,
                    borderColor: "divider",
                    display: "grid",
                    gap: { xs: 0.5, md: 2 },
                    gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "220px minmax(0, 1fr) auto" },
                    px: { xs: 2, md: 2.5 },
                    py: 1.1
                  }}
                >
                  <Typography sx={{ fontWeight: 600 }} variant="body2">
                    {c.label}
                  </Typography>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ overflowWrap: "anywhere" }} variant="body2">
                      {c.summary}
                    </Typography>
                    {c.detail ? (
                      <Typography color="text.secondary" sx={{ display: "block", overflowWrap: "anywhere" }} variant="caption">
                        {c.detail}
                      </Typography>
                    ) : null}
                  </Box>
                  <Box sx={{ justifySelf: { md: "end" } }}>
                    <StatusPill status={c.status} />
                  </Box>
                </Box>
              ))}
            </Box>
          </Paper>
        );
      })}
    </Stack>
  );
}

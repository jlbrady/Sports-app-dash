import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import { Box, Paper, Stack, Typography } from "@mui/material";
import { Fragment } from "react";

import { StatusDot } from "@/components/system/status";
import type { CheckStatus, SystemCheckDto } from "@/lib/system/types";
import { STATUS_META, pipelineStages, worst } from "@/lib/system/view";

/**
 * Where the data goes, left to right, with the server underneath everything: a fault shows
 * up at the stage it breaks, so "the board is stale" can be traced to its cause.
 */
export function PipelineFlow({ checks, serverStatus }: { checks: SystemCheckDto[]; serverStatus: CheckStatus }) {
  const stages = pipelineStages(checks);
  const server = STATUS_META[serverStatus];

  return (
    <Paper component="section" aria-label="Data flow" sx={{ minWidth: 0, p: { xs: 2, md: 2.5 } }}>
      <Typography component="h2" sx={{ fontWeight: 600, mb: 1.5 }} variant="subtitle1">
        End-to-end data flow
      </Typography>
      <Stack direction={{ xs: "column", md: "row" }} sx={{ alignItems: "stretch", gap: { xs: 1, md: 0.75 } }}>
        {stages.map((stage, index) => {
          const meta = STATUS_META[stage.status];
          return (
            <Fragment key={stage.id}>
              <Box
                sx={{
                  backgroundColor: meta.bg,
                  border: 1,
                  borderColor: meta.color,
                  borderRadius: 2,
                  flex: 1,
                  minWidth: 0,
                  px: 1.5,
                  py: 1.25
                }}
              >
                <Stack direction="row" sx={{ alignItems: "center", gap: 0.9 }}>
                  <StatusDot status={stage.status} />
                  <Typography sx={{ fontWeight: 700 }} variant="body2">
                    {stage.label}
                  </Typography>
                </Stack>
                <Typography
                  color={stage.status === "ok" ? "text.secondary" : meta.fg}
                  sx={{ display: "block", mt: 0.5, overflowWrap: "anywhere" }}
                  variant="caption"
                >
                  {stage.note}
                </Typography>
              </Box>
              {index < stages.length - 1 ? (
                <Box
                  aria-hidden
                  sx={{
                    alignItems: "center",
                    color: "text.disabled",
                    display: "flex",
                    justifyContent: "center",
                    transform: { xs: "rotate(90deg)", md: "none" }
                  }}
                >
                  <ArrowForwardRoundedIcon fontSize="small" />
                </Box>
              ) : null}
            </Fragment>
          );
        })}
      </Stack>
      <Box
        sx={{
          alignItems: "center",
          backgroundColor: server.bg,
          borderRadius: 2,
          display: "flex",
          gap: 1,
          mt: 1.25,
          px: 1.5,
          py: 0.9
        }}
      >
        <StatusDot status={serverStatus} />
        <Typography variant="body2">
          <Box component="span" sx={{ fontWeight: 700 }}>
            Server
          </Box>{" "}
          <Box component="span" sx={{ color: "text.secondary" }}>
            — everything above runs on one 1-vCPU droplet: CPU, memory, disk, containers and system services.
          </Box>
        </Typography>
      </Box>
    </Paper>
  );
}

export function serverStatusOf(checks: SystemCheckDto[]): CheckStatus {
  const server = checks.filter((c) => c.group === "Server" || c.group === "Storage");
  return server.length ? worst(server.map((c) => c.status)) : "unknown";
}

"use client";

import {
  Box,
  Chip,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography
} from "@mui/material";
import { useMemo, useState } from "react";

import type { ObservationListItemView } from "@/lib/research/types";
import { SourceNotice } from "@/components/research/source-notice";
import type { SourceStatus } from "@/lib/research/freshness";

export function ObservationsTable({
  observations,
  freshness
}: {
  observations: ObservationListItemView[];
  freshness?: SourceStatus;
}) {
  const [scope, setScope] = useState<"ALL" | "attached" | "census">("ALL");

  const rows = useMemo(
    () =>
      observations.filter((row) => {
        if (scope === "attached" && row.scopeLabel !== "Opportunity") return false;
        if (scope === "census" && row.scopeLabel !== "Census") return false;
        return true;
      }),
    [observations, scope]
  );

  return (
    <Paper sx={{ borderRadius: "8px", overflow: "hidden" }}>
      {freshness ? (
        <Box sx={{ "&:empty": { display: "none" }, px: { xs: 2, md: 2.5 }, pt: 1.5 }}>
          <SourceNotice status={freshness} />
        </Box>
      ) : null}
      <Stack
        direction={{ xs: "column", lg: "row" }}
        gap={2}
        justifyContent="space-between"
        sx={{ p: 2.25 }}
      >
        <Stack spacing={0.75}>
          <Typography color="text.secondary" variant="overline">
            Observation census
          </Typography>
          <Typography variant="h6">
            {rows.length} of {observations.length} observations
          </Typography>
          <Typography color="text.secondary" sx={{ maxWidth: 700 }} variant="body2">
            Stored observations and rejection evidence. These rows are not recommendations.
          </Typography>
        </Stack>

        <Stack
          direction={{ xs: "column", sm: "row" }}
          gap={1.5}
          sx={{ alignSelf: { lg: "flex-start" }, flexWrap: { sm: "wrap" } }}
        >
          <TextField
            label="Scope"
            onChange={(event) => setScope(event.target.value as typeof scope)}
            select
            size="small"
            sx={{ minWidth: { xs: 0, sm: 150 }, width: { xs: "100%", sm: "auto" } }}
            value={scope}
          >
            <MenuItem value="ALL">All observations</MenuItem>
            <MenuItem value="attached">Opportunity-linked</MenuItem>
            <MenuItem value="census">Unattached census</MenuItem>
          </TextField>
        </Stack>
      </Stack>

      <TableContainer sx={{ maxHeight: 760, maxWidth: "100%", overflowX: "auto" }}>
        <Table
          aria-label="Observation census. Scroll horizontally for all columns."
          size="small"
          stickyHeader
        >
          <TableHead>
            <TableRow>
              <TableCell>Event</TableCell>
              <TableCell>Selection</TableCell>
              <TableCell>Scope</TableCell>
              <TableCell align="right">Market price</TableCell>
              <TableCell align="right">Fair prob.</TableCell>
              <TableCell align="right">Raw edge</TableCell>
              <TableCell align="right">Expected return</TableCell>
              <TableCell>Observed / source</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} sx={{ py: 4, textAlign: "center" }}>
                  <Typography color="text.secondary" variant="body2">
                    No observations match these filters.
                  </Typography>
                </TableCell>
              </TableRow>
            ) : null}
            {rows.map((row) => (
              <TableRow hover key={row.id}>
                <TableCell sx={{ minWidth: 220 }}>
                  <Typography variant="body2">{row.eventName}</Typography>
                  <Typography color="text.secondary" variant="caption">
                    {row.league}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">{row.selectionLabel}</Typography>
                  <Typography color="text.secondary" variant="caption">
                    {row.marketLabel}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Stack alignItems="flex-start" spacing={0.5}>
                    <Chip
                      color={row.scopeLabel === "Census" ? "warning" : "default"}
                      label={row.scopeLabel}
                      size="small"
                      variant="outlined"
                    />
                    <Chip
                      color={row.environment === "synthetic" ? "warning" : "default"}
                      label={row.environment === "synthetic" ? "Synthetic" : "Live"}
                      size="small"
                      variant="outlined"
                    />
                  </Stack>
                </TableCell>
                <TableCell align="right" sx={{ fontFamily: "var(--font-mono)" }}>
                  {row.marketPricePercent}
                </TableCell>
                <TableCell align="right" sx={{ fontFamily: "var(--font-mono)" }}>
                  {row.fairProbabilityPercent}
                </TableCell>
                <TableCell align="right" sx={{ fontFamily: "var(--font-mono)" }}>
                  {row.rawEdgePoints}
                </TableCell>
                <TableCell align="right" sx={{ fontFamily: "var(--font-mono)" }}>
                  {row.expectedReturnPercent}
                </TableCell>
                <TableCell>
                  <Typography variant="body2">{row.observedAtEt}</Typography>
                  <Typography color="text.secondary" variant="caption">
                    {row.source} · {row.quoteAge}
                  </Typography>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  );
}

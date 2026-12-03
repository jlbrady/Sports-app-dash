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

import { SortableHeader, useTableSort } from "@/components/sortable";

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

  const filtered = useMemo(
    () =>
      observations.filter((row) => {
        if (scope === "attached" && row.scopeLabel !== "Opportunity") return false;
        if (scope === "census" && row.scopeLabel !== "Census") return false;
        return true;
      }),
    [observations, scope]
  );
  const { rows, sort, onSort } = useTableSort(filtered, {
    event: (r) => r.eventName,
    selection: (r) => `${r.selectionLabel} ${r.marketLabel}`,
    book: (r) => r.bookLabel,
    scope: (r) => r.scopeLabel,
    price: (r) => r.marketPricePercent,
    fair: (r) => r.fairProbabilityPercent,
    edge: (r) => r.rawEdgePoints,
    return: (r) => r.expectedReturnPercent,
    observed: (r) => Date.parse(r.observedAtIso)
  }, { key: "observed", direction: "desc" });
  const head = { sort, onSort };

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
              <SortableHeader id="event" {...head}>Event</SortableHeader>
              <SortableHeader id="selection" {...head}>Selection</SortableHeader>
              <SortableHeader id="book" {...head}>Book</SortableHeader>
              <SortableHeader id="scope" {...head}>Scope</SortableHeader>
              <SortableHeader align="right" id="price" {...head}>Market price</SortableHeader>
              <SortableHeader align="right" id="fair" {...head}>Fair prob.</SortableHeader>
              <SortableHeader align="right" id="edge" {...head}>Raw edge</SortableHeader>
              <SortableHeader align="right" id="return" {...head}>Expected return</SortableHeader>
              <SortableHeader id="observed" {...head}>Observed / source</SortableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} sx={{ py: 4, textAlign: "center" }}>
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
                  <Chip label={row.bookLabel} size="small" variant="outlined" />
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
                <TableCell
                  align="right"
                  sx={{ fontFamily: "var(--font-mono)" }}
                  title={row.fairValid ? undefined : "No current Pinnacle price for this line: no fair value, edge or EV."}
                >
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

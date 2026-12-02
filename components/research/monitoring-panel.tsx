"use client";

import {
  Paper,
  Stack,
  Table,
  TableBody,
  TableContainer,
  TableCell,
  TableHead,
  TableRow,
  Typography
} from "@mui/material";

import { SortableHeader, useTableSort } from "@/components/sortable";
import type { MonitoringView } from "@/lib/research/types";

/**
 * League coverage of the runner's last cycle, from `/api/v1/monitoring`. Runner health and
 * request budget are on the System page's own checks and panels; the offline prospective ledger
 * is not in use and is no longer shown.
 */
export function MonitoringPanel({ view }: { view: MonitoringView }) {
  const { rows: coverage, sort, onSort } = useTableSort(view.coverageRows, {
    league: (r) => r.league,
    events: (r) => r.events,
    obs: (r) => r.observations,
    fresh: (r) => r.freshEligibleMarkets,
    ev: (r) => r.positiveNetEvCandidates,
    entries: (r) => r.paperEntries,
    gap: (r) => r.coverageGap ?? r.settlementCoverageLabel
  });
  const head = { sort, onSort };
  return (
    <Paper sx={{ minWidth: 0, borderRadius: 2, p: { xs: 1, sm: 2.25 }, boxShadow: "none" }}>
      <Typography color="text.secondary" sx={{ mt: 0.5 }} variant="caption">
        {view.coverageGeneratedAtLabel}
      </Typography>
      <TableContainer sx={{ overflowX: "auto" }}><Table size="small" sx={{ mt: 0.75 }}>
        <TableHead>
          <TableRow>
            <SortableHeader id="league" {...head}>League</SortableHeader>
            <SortableHeader align="right" id="events" {...head}>Events</SortableHeader>
            <SortableHeader align="right" id="obs" {...head}>Obs.</SortableHeader>
            <SortableHeader align="right" id="fresh" {...head}>Fresh eligible</SortableHeader>
            <SortableHeader align="right" id="ev" {...head}>+Net EV</SortableHeader>
            <SortableHeader align="right" id="entries" {...head}>Paper entries</SortableHeader>
            <SortableHeader id="gap" {...head}>Gap / rejections</SortableHeader>
          </TableRow>
        </TableHead>
        <TableBody>
          {coverage.map((row) => (
            <TableRow key={`${row.sport}:${row.league}`}>
              <TableCell>
                <Typography variant="body2">{row.league}</Typography>
                <Typography color="text.secondary" variant="caption">
                  {row.sport}
                </Typography>
              </TableCell>
              <TableCell align="right">{row.events}</TableCell>
              <TableCell align="right">{row.observations}</TableCell>
              <TableCell align="right">{row.freshEligibleMarkets}</TableCell>
              <TableCell align="right">{row.positiveNetEvCandidates}</TableCell>
              <TableCell align="right">{row.paperEntries}</TableCell>
              <TableCell sx={{ minWidth: 230 }}>
                <Typography variant="caption">
                  {row.coverageGap ?? row.settlementCoverageLabel}
                </Typography>
                <Typography color="text.secondary" sx={{ display: "block" }} variant="caption">
                  Rejections: {row.rejectionSummary}
                </Typography>
              </TableCell>
            </TableRow>
          ))}
          {view.coverageRows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={7}>
                Coverage is unavailable; no cycle report has been persisted.
              </TableCell>
            </TableRow>
          ) : null}
        </TableBody>
      </Table></TableContainer>
      {view.unsupportedCoverage.length > 0 ? (
        <Stack spacing={0.4} sx={{ mt: 1 }}>
          {view.unsupportedCoverage.map((item) => (
            <Typography color="warning.main" key={item} variant="caption">
              Excluded · {item}
            </Typography>
          ))}
        </Stack>
      ) : null}

    </Paper>
  );
}

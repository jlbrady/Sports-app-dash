"use client";

import { Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from "@mui/material";

import { SortableHeader, useTableSort } from "@/components/sortable";
import { EmptyState, Section } from "@/components/research/section";
import type { LeaguePerformanceView } from "@/lib/research/types";

const NUM = { textAlign: "right", whiteSpace: "nowrap" } as const;

export function PerformanceBreakdown({
  rows,
  title = "By league",
  groupHeader = "League",
  description
}: {
  rows: LeaguePerformanceView[];
  title?: string;
  groupHeader?: string;
  description?: string;
}) {
  const { rows: sorted, sort, onSort } = useTableSort(rows, {
    group: (r) => r.league,
    trades: (r) => r.totalTrades,
    open: (r) => r.openTrades,
    record: (r) => r.wins - r.losses,
    stake: (r) => (r.closedTrades ? r.totalStakeLabel : null),
    pnl: (r) => (r.closedTrades ? r.realizedNetPnlValue : null),
    return: (r) => (r.closedTrades ? r.returnPercentLabel : null)
  });
  const head = { sort, onSort };
  return (
    <Section description={description} flush title={title}>
      {rows.length === 0 ? (
        <EmptyState title="No paper trades recorded yet" />
      ) : (
        <TableContainer sx={{ overflowX: "auto" }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <SortableHeader id="group" {...head}>{groupHeader}</SortableHeader>
                <SortableHeader id="trades" sx={NUM} {...head}>Trades</SortableHeader>
                <SortableHeader id="open" sx={NUM} {...head}>Open</SortableHeader>
                <SortableHeader id="record" sx={NUM} {...head}>W–L–P–V</SortableHeader>
                <SortableHeader id="stake" sx={NUM} {...head}>Settled stake</SortableHeader>
                <SortableHeader id="pnl" sx={NUM} {...head}>Realized P&amp;L</SortableHeader>
                <SortableHeader id="return" sx={NUM} {...head}>Return</SortableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {sorted.map((row) => (
                <TableRow key={`${row.sport}:${row.league}`}>
                  <TableCell>
                    <Typography sx={{ fontWeight: 600 }} variant="body2">
                      {row.league}
                    </Typography>
                  </TableCell>
                  <TableCell sx={NUM}>{row.totalTrades}</TableCell>
                  <TableCell sx={NUM}>{row.openTrades}</TableCell>
                  <TableCell sx={NUM}>
                    {row.wins}–{row.losses}–{row.pushes}–{row.voids}
                  </TableCell>
                  <TableCell sx={NUM}>{row.closedTrades ? row.totalStakeLabel : "—"}</TableCell>
                  <TableCell
                    sx={{
                      ...NUM,
                      color:
                        row.realizedNetPnlValue > 0
                          ? "success.main"
                          : row.realizedNetPnlValue < 0
                            ? "error.main"
                            : "text.secondary",
                      fontWeight: 600
                    }}
                  >
                    {row.closedTrades ? row.realizedNetPnlLabel : "—"}
                  </TableCell>
                  <TableCell sx={NUM}>{row.closedTrades ? row.returnPercentLabel : "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Section>
  );
}

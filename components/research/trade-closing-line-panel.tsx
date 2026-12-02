"use client";

import { Chip, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from "@mui/material";

import { SortableHeader, useTableSort } from "@/components/sortable";
import { EmptyState, Section } from "@/components/research/section";
import type { TradeClosingLineRowView } from "@/lib/research/types";
import { SourceNotice } from "@/components/research/source-notice";
import type { SourceStatus } from "@/lib/research/freshness";

const NUM = { textAlign: "right", whiteSpace: "nowrap" } as const;

const toneColor = (tone: TradeClosingLineRowView["tone"]) =>
  tone === "negative" ? "error.main" : tone === "positive" ? "success.main" : undefined;

/**
 * Closing-line value of the paper trades themselves (`clv-trades-v2`): each simulated fill
 * scored against the last valid Pinnacle reference before the start. Available hours before
 * settlement. All numbers come from the API.
 */
export function TradeClosingLinePanel({
  rows,
  minEvents,
  methodologyVersion,
  freshness
}: {
  rows: TradeClosingLineRowView[];
  minEvents: number;
  /** From the API, so the chip names the method that produced these numbers. */
  methodologyVersion: string;
  freshness?: SourceStatus;
}) {
  const { rows: sorted, sort, onSort } = useTableSort(rows, {
    group: (r) => r.group,
    cohort: (r) => r.label,
    trades: (r) => r.trades,
    events: (r) => r.closedEvents,
    awaiting: (r) => r.awaiting,
    clv: (r) => r.meanLabel.split("±")[0],
    move: (r) => r.fairMoveLabel.split("±")[0]
  });
  const head = { sort, onSort };
  return (
    <Section
      notice={freshness ? <SourceNotice status={freshness} /> : undefined}
      action={<Chip label={methodologyVersion} size="small" variant="outlined" />}
      description={`Did the trades we took beat the closing price? Net CLV = closing fair (robust de-vig, the one entries are decided on) − entry price − fee, per contract, averaged by event (± standard error). Colour appears only from ${minEvents} closed events; below that it is not evidence. Fair move: how far Pinnacle moved from entry to close.`}
      flush
      title="Paper-trade closing-line value"
    >
      {rows.length === 0 ? (
        <EmptyState title="No paper trades recorded yet" />
      ) : (
        <TableContainer sx={{ overflowX: "auto" }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <SortableHeader id="group" {...head}>Group</SortableHeader>
                <SortableHeader id="cohort" {...head}>Cohort</SortableHeader>
                <SortableHeader id="trades" sx={NUM} {...head}>Trades</SortableHeader>
                <SortableHeader id="events" sx={NUM} {...head}>Closed events</SortableHeader>
                <SortableHeader id="awaiting" sx={NUM} {...head}>Awaiting</SortableHeader>
                <SortableHeader id="clv" sx={NUM} {...head}>Net CLV / contract</SortableHeader>
                <SortableHeader id="move" sx={NUM} {...head}>Fair move</SortableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {sorted.map((row) => (
                <TableRow key={row.key}>
                  <TableCell sx={{ color: "text.secondary", whiteSpace: "nowrap" }}>{row.group}</TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>{row.label}</TableCell>
                  <TableCell sx={NUM}>{row.trades}</TableCell>
                  <TableCell sx={NUM}>{row.closedEvents}</TableCell>
                  <TableCell sx={NUM}>{row.awaiting}</TableCell>
                  <TableCell sx={{ ...NUM, color: toneColor(row.tone), fontWeight: 600 }}>{row.meanLabel}</TableCell>
                  <TableCell sx={NUM}>{row.fairMoveLabel}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Section>
  );
}

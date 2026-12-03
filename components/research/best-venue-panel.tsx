"use client";

import { Box, Chip, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tooltip, Typography } from "@mui/material";

import { EmptyState, Section } from "@/components/research/section";
import { SourceNotice } from "@/components/research/source-notice";
import { SortableHeader, useTableSort } from "@/components/sortable";
import { formatCurrency } from "@/lib/research/adapter";
import { bookLabel } from "@/lib/research/books";
import type { SourceStatus } from "@/lib/research/freshness";
import type { BestVenueSummaryDto, TradeView } from "@/lib/research/types";

const NUM = { textAlign: "right", whiteSpace: "nowrap" } as const;

function pnlColor(value: number | null | undefined) {
  return !value ? undefined : value > 0 ? "success.main" : "error.main";
}

/**
 * The $10 best-venue paper strategy (`ssd-paper-ev-best`): per game it takes one position on
 * whichever book (Kalshi, Novig, ProphetX) offers the most expected profit against Pinnacle.
 * Shows each book's share and results, then every entry with what the other books offered.
 */
export function BestVenuePanel({
  summary,
  trades,
  freshness
}: {
  summary: BestVenueSummaryDto;
  trades: TradeView[];
  freshness?: SourceStatus;
}) {
  const bookRows = Object.entries(summary.by_venue).map(([venue, row]) => ({
    venue,
    label: bookLabel(venue),
    ...row,
    netPnl: Number(row.net_pnl),
    margin: row.mean_margin_over_next_best === null ? null : Number(row.mean_margin_over_next_best)
  }));
  const books = useTableSort(bookRows, {
    book: (r) => r.label,
    entries: (r) => r.entries,
    open: (r) => r.open,
    settled: (r) => r.settled,
    pnl: (r) => (r.settled ? r.netPnl : null),
    contested: (r) => r.contested_entries,
    margin: (r) => r.margin
  });
  const entries = useTableSort(trades, {
    event: (t) => `${t.eventName} ${t.marketLabel} ${t.selectionLabel}`,
    book: (t) => t.bookLabel,
    ask: (t) => t.entryAskLabel,
    ev: (t) => t.evPerContractValue,
    expected: (t) => t.expectedPnlValue,
    result: (t) => (t.status === "open" ? null : t.netPnlValue),
    others: (t) => t.alternatives.filter((a) => a.qualified && !a.lineLabel).length,
    opened: (t) => Date.parse(t.openedAtIso)
  }, { key: "opened", direction: "desc" });
  const booksHead = { sort: books.sort, onSort: books.onSort };
  const entriesHead = { sort: entries.sort, onSort: entries.onSort };

  return (
    <Section
      action={<Chip label={`${summary.strategy_id} ${summary.strategy_version}`} size="small" variant="outlined" />}
      description="One $10 paper position per game, on whichever book (Kalshi, Novig, ProphetX) offers the most expected profit against the Pinnacle fair after that book's fee. Margin: how much more the chosen book's position was expected to make than the best other book that also qualified. Paper only; nothing here is sent to a venue."
      flush
      notice={freshness ? <SourceNotice status={freshness} /> : undefined}
      title="Best-venue strategy by book"
    >
      {summary.entries === 0 ? (
        <EmptyState title="No best-venue positions yet" />
      ) : (
        <>
          <TableContainer sx={{ overflowX: "auto" }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <SortableHeader id="book" {...booksHead}>Book</SortableHeader>
                  <SortableHeader id="entries" sx={NUM} {...booksHead}>Entries</SortableHeader>
                  <SortableHeader id="open" sx={NUM} {...booksHead}>Open</SortableHeader>
                  <SortableHeader id="settled" sx={NUM} {...booksHead}>Settled</SortableHeader>
                  <SortableHeader id="pnl" sx={NUM} {...booksHead}>Realized P&amp;L</SortableHeader>
                  <SortableHeader id="contested" sx={NUM} {...booksHead}>Won against another book</SortableHeader>
                  <SortableHeader id="margin" sx={NUM} {...booksHead}>Avg margin</SortableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {books.rows.map((row) => (
                  <TableRow key={row.venue}>
                    <TableCell sx={{ fontWeight: 600 }}>{row.label}</TableCell>
                    <TableCell sx={NUM}>{row.entries}</TableCell>
                    <TableCell sx={NUM}>{row.open}</TableCell>
                    <TableCell sx={NUM}>{row.settled}</TableCell>
                    <TableCell sx={{ ...NUM, color: pnlColor(row.settled ? row.netPnl : null), fontWeight: 600 }}>
                      {row.settled ? formatCurrency(row.netPnl, { signed: true }) : "—"}
                    </TableCell>
                    <TableCell sx={NUM}>{row.contested_entries}</TableCell>
                    <TableCell sx={NUM}>{row.margin === null ? "—" : formatCurrency(row.margin, { signed: true })}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          <Box sx={{ borderTop: 1, borderColor: "divider", px: { xs: 2, md: 2.5 }, pt: 2, pb: 1 }}>
            <Typography sx={{ fontWeight: 600 }} variant="subtitle2">
              Positions ({trades.length})
            </Typography>
            <Typography color="text.secondary" variant="caption">
              Prices in cents per $1 contract. Other books: what the other books offered on the same game at entry
              (a different line is named in brackets); &ldquo;not eligible&rdquo; books did not qualify (hover for why).
            </Typography>
          </Box>
          <TableContainer sx={{ overflowX: "auto" }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <SortableHeader id="event" {...entriesHead}>Event · market · selection</SortableHeader>
                  <SortableHeader id="book" {...entriesHead}>Book</SortableHeader>
                  <SortableHeader id="ask" sx={NUM} {...entriesHead}>Ask</SortableHeader>
                  <SortableHeader id="ev" sx={NUM} {...entriesHead}>EV / ct</SortableHeader>
                  <SortableHeader id="expected" sx={NUM} {...entriesHead}>Exp. P&amp;L</SortableHeader>
                  <SortableHeader id="result" sx={NUM} {...entriesHead}>Result</SortableHeader>
                  <SortableHeader id="others" {...entriesHead}>Other books at entry</SortableHeader>
                  <SortableHeader id="opened" {...entriesHead}>Opened</SortableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {entries.rows.map((trade) => (
                  <TableRow hover key={trade.id}>
                    <TableCell sx={{ minWidth: 220 }}>
                      <Typography sx={{ fontWeight: 600 }} variant="body2">
                        {trade.eventName}
                      </Typography>
                      <Typography color="text.secondary" variant="caption">
                        {trade.league} · {trade.marketLabel} · {trade.selectionLabel}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip label={trade.bookLabel} size="small" />
                    </TableCell>
                    <TableCell sx={NUM}>{trade.entryAskLabel}</TableCell>
                    <TableCell sx={{ ...NUM, color: pnlColor(trade.evPerContractValue) }}>{trade.evPerContractLabel}</TableCell>
                    <TableCell sx={{ ...NUM, fontStyle: "italic" }}>{trade.expectedPnlLabel}</TableCell>
                    <TableCell sx={{ ...NUM, color: pnlColor(trade.status === "open" ? null : trade.netPnlValue), fontWeight: 600 }}>
                      {trade.status === "open" ? "Open" : `${trade.statusLabel} ${trade.netPnlLabel}`}
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.5 }}>
                        {trade.alternatives.length === 0 ? (
                          <Typography color="text.secondary" variant="caption">
                            No other book listed this game
                          </Typography>
                        ) : (
                          trade.alternatives.map((alt, index) => (
                            <Tooltip
                              key={`${alt.bookLabel}-${index}`}
                              title={
                                alt.qualified
                                  ? `Qualified (expected ${alt.expectedProfitLabel} on the position); ${trade.bookLabel} was more lucrative`
                                  : `Not eligible: ${alt.reason}`
                              }
                            >
                              <Chip
                                label={`${alt.bookLabel}${alt.lineLabel ? ` (${alt.lineLabel})` : ""} ${
                                  alt.qualified ? `${alt.askLabel} · ${alt.evPerContractLabel}` : "· not eligible"
                                }`}
                                size="small"
                                variant="outlined"
                              />
                            </Tooltip>
                          ))
                        )}
                      </Stack>
                    </TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>{trade.openedAtEt}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}
    </Section>
  );
}

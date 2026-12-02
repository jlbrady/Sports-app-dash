"use client";

import {
  Alert,
  Box,
  Chip,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography
} from "@mui/material";

import { SortableHeader, useTableSort } from "@/components/sortable";
import { EmptyState, Section } from "@/components/research/section";
import type { ClosingLineView } from "@/lib/research/types";
import { SourceNotice } from "@/components/research/source-notice";
import type { SourceStatus } from "@/lib/research/freshness";

const toneColor = (tone: "positive" | "negative" | "neutral") =>
  tone === "negative" ? "error.main" : tone === "positive" ? "success.main" : undefined;

const NUM = { textAlign: "right", whiteSpace: "nowrap" } as const;

/**
 * Closing-line evidence from `/api/v1/evaluation/closing-line` (`clv-v2`, robust fair). Every number is
 * formatted from the API; nothing is recomputed here. It measures whether apparent edges were
 * confirmed by the closing reference price. It is not a trade record.
 */
const VISIBLE_ROWS = 15;

export function ClosingLinePanel({ view, freshness }: { view: ClosingLineView; freshness?: SourceStatus }) {
  const items = useTableSort(view.items, {
    event: (i) => i.eventName,
    line: (i) => i.lineSourceLabel,
    ask: (i) => i.entryAskLabel,
    fee: (i) => i.entryFeeLabel,
    edge: (i) => i.entryRawEdgeLabel,
    status: (i) => i.statusLabel,
    close: (i) => i.closeFairLabel,
    clv: (i) => i.netClvLabel
  });
  // Sorted across every item, then the first VISIBLE_ROWS shown.
  const rows = items.rows.slice(0, VISIBLE_ROWS);
  const cohorts = useTableSort(view.byLineSource, {
    line: (c) => c.label,
    candidates: (c) => c.candidates,
    closed: (c) => c.closed,
    events: (c) => c.closedEvents,
    mean: (c) => c.meanLabel.split("±")[0],
    evidence: (c) => c.sampleSufficient
  });
  const cohortHead = { sort: cohorts.sort, onSort: cohorts.onSort };
  const itemHead = { sort: items.sort, onSort: items.onSort };

  return (
    <Section
      notice={freshness ? <SourceNotice status={freshness} /> : undefined}
      action={
        <Stack direction="row" gap={1}>
          <Chip label={view.methodologyVersion} size="small" variant="outlined" />
          <Chip
            color={view.sampleSufficient ? "success" : "warning"}
            label={view.sampleSufficient ? "Sample sufficient" : "Insufficient sample"}
            size="small"
            variant="outlined"
          />
        </Stack>
      }
      description="Did the reference price confirm the edge by the start? Net CLV = closing fair − entry ask − fee, per contract. Evidence about the method, not P&L."
      flush
      title="Closing-line evidence"
    >
      <Box sx={{ px: { xs: 2, md: 2.5 }, py: 2 }}>
        {!view.sampleSufficient ? (
          <Alert severity="info" sx={{ mb: 2 }} variant="outlined">
            {view.sampleLabel}
          </Alert>
        ) : null}

        <Box
          sx={{
            display: "grid",
            gap: 2,
            gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(3, minmax(0, 1fr))", md: "repeat(6, minmax(0, 1fr))" }
          }}
        >
          {view.counts.map((count) => (
            <Box key={count.label} sx={{ minWidth: 0 }}>
              <Typography color="text.secondary" sx={{ display: "block" }} variant="caption">
                {count.label}
              </Typography>
              <Typography sx={{ fontWeight: 600 }} variant="h6">
                {count.value}
              </Typography>
            </Box>
          ))}
          <Box sx={{ minWidth: 0 }}>
            <Typography color="text.secondary" sx={{ display: "block" }} variant="caption">
              Mean net CLV (by event)
            </Typography>
            <Typography sx={{ color: toneColor(view.meanByEventTone), fontWeight: 600 }} variant="body1">
              {view.meanByEventLabel}
            </Typography>
          </Box>
        </Box>

        {view.byLineSource.length > 0 ? (
          <TableContainer sx={{ mt: 2, overflowX: "auto" }}>
            <Table aria-label="Closing-line value by reference line" size="small">
              <TableHead>
                <TableRow>
                  <SortableHeader id="line" {...cohortHead}>Reference line</SortableHeader>
                  <SortableHeader id="candidates" sx={NUM} {...cohortHead}>Candidates</SortableHeader>
                  <SortableHeader id="closed" sx={NUM} {...cohortHead}>Closed</SortableHeader>
                  <SortableHeader id="events" sx={NUM} {...cohortHead}>Closed events</SortableHeader>
                  <SortableHeader id="mean" sx={NUM} {...cohortHead}>Mean net CLV</SortableHeader>
                  <SortableHeader id="evidence" {...cohortHead}>Evidence</SortableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {cohorts.rows.map((cohort) => (
                  <TableRow key={cohort.key}>
                    <TableCell sx={{ fontWeight: 600 }}>{cohort.label}</TableCell>
                    <TableCell sx={NUM}>{cohort.candidates}</TableCell>
                    <TableCell sx={NUM}>{cohort.closed}</TableCell>
                    <TableCell sx={NUM}>{cohort.closedEvents}</TableCell>
                    <TableCell sx={{ ...NUM, color: toneColor(cohort.tone) }}>{cohort.meanLabel}</TableCell>
                    <TableCell>{cohort.sampleSufficient ? "Sufficient" : "Too few events"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        ) : null}
      </Box>

      {view.items.length === 0 ? (
        <EmptyState title="No fee-clearing candidate in this window" />
      ) : (
        <TableContainer sx={{ borderTop: 1, borderColor: "divider", overflowX: "auto" }}>
          <Table aria-label="Closing-line candidates" size="small">
            <TableHead>
              <TableRow>
                <SortableHeader id="event" {...itemHead}>Event · market</SortableHeader>
                <SortableHeader id="line" {...itemHead}>Line</SortableHeader>
                <SortableHeader id="ask" sx={NUM} {...itemHead}>Entry ask</SortableHeader>
                <SortableHeader id="fee" sx={NUM} {...itemHead}>Fee</SortableHeader>
                <SortableHeader id="edge" sx={NUM} {...itemHead}>Raw edge</SortableHeader>
                <SortableHeader id="status" {...itemHead}>Status</SortableHeader>
                <SortableHeader id="close" sx={NUM} {...itemHead}>Close fair</SortableHeader>
                <SortableHeader id="clv" sx={NUM} {...itemHead}>Net CLV</SortableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((item) => (
                <TableRow key={item.id}>
                  <TableCell sx={{ minWidth: 220 }}>
                    <Typography sx={{ fontWeight: 600 }} variant="body2">
                      {item.eventName}
                    </Typography>
                    <Typography color="text.secondary" variant="caption">
                      {item.league} · {item.marketLabel} · {item.startLabel}
                    </Typography>
                  </TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>{item.lineSourceLabel}</TableCell>
                  <TableCell sx={NUM}>{item.entryAskLabel}</TableCell>
                  <TableCell sx={NUM}>{item.entryFeeLabel}</TableCell>
                  <TableCell sx={NUM}>{item.entryRawEdgeLabel}</TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>{item.statusLabel}</TableCell>
                  <TableCell sx={NUM}>{item.closeFairLabel}</TableCell>
                  <TableCell sx={{ ...NUM, color: toneColor(item.netClvTone), fontWeight: 600 }}>
                    {item.netClvLabel}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {view.items.length > rows.length ? (
        <Typography color="text.secondary" sx={{ display: "block", px: 2.5, py: 1.25 }} variant="caption">
          Showing {rows.length} of {view.items.length} candidates (closed evidence first, then newest).
        </Typography>
      ) : null}
    </Section>
  );
}

import {
  Alert,
  Box,
  Chip,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography
} from "@mui/material";

import type { ClosingLineView } from "@/lib/research/types";

const toneColor = (tone: "positive" | "negative" | "neutral") =>
  tone === "negative" ? "error.main" : tone === "positive" ? "success.main" : undefined;

/**
 * Closing-line evidence from the backend `/api/v1/evaluation/closing-line` (`clv-v1`).
 * Every number is formatted from the API; nothing is recomputed here. This measures whether
 * apparent edges were confirmed by the closing reference price. It is not a trade record.
 */
const VISIBLE_ROWS = 12;

export function ClosingLinePanel({ view }: { view: ClosingLineView }) {
  const rows = view.items.slice(0, VISIBLE_ROWS);

  return (
    <Paper aria-labelledby="closing-line-heading" component="section" sx={{ borderRadius: "20px", p: 2.25 }}>
      <Stack direction="row" sx={{ alignItems: "center", flexWrap: "wrap", gap: 1 }}>
        <Typography id="closing-line-heading" variant="h6">
          Closing-line evidence
        </Typography>
        <Chip label={view.methodologyVersion} size="small" variant="outlined" />
        <Chip
          color={view.sampleSufficient ? "success" : "warning"}
          label={view.sampleSufficient ? "Sample sufficient" : "Insufficient sample"}
          size="small"
        />
      </Stack>

      <Typography color="text.secondary" sx={{ mt: 0.75 }} variant="body2">
        Evidence about the pricing method, not trades and not realized P&amp;L. For every candidate whose
        raw edge beat the fee, it compares the entry ask with the reference (no-vig) price just before
        the start. Net CLV = closing fair − entry ask − fee. Allowances are not applied, because this
        measures whether they are needed.
      </Typography>

      {!view.sampleSufficient ? (
        <Alert severity="warning" sx={{ mt: 1.5 }} variant="outlined">
          {view.sampleLabel}
        </Alert>
      ) : null}

      <Box
        sx={{
          display: "grid",
          gap: 1.5,
          gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(5, minmax(0, 1fr))" },
          mt: 1.75
        }}
      >
        {view.counts.map((count) => (
          <Box key={count.label}>
            <Typography color="text.secondary" variant="caption">
              {count.label}
            </Typography>
            <Typography variant="h6">{count.value}</Typography>
          </Box>
        ))}
      </Box>

      <Stack spacing={0.5} sx={{ mt: 1.5 }}>
        <Row label="Mean net CLV (clustered by event)" tone={view.meanByEventTone} value={view.meanByEventLabel} />
        <Row label="Positive net CLV share" value={view.positiveShareLabel} />
        <Row label="Scope" value={view.windowLabel} />
        <Row label="Reported at" value={view.generatedAtLabel} />
      </Stack>

      <TableContainer sx={{ mt: 1.75, overflowX: "auto" }}>
        <Table aria-label="Closing-line candidates" size="small">
          <TableHead>
            <TableRow>
              <TableCell>Event</TableCell>
              <TableCell>Market</TableCell>
              <TableCell align="right">Entry ask</TableCell>
              <TableCell align="right">Fee</TableCell>
              <TableCell align="right">Raw edge</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">Close fair</TableCell>
              <TableCell align="right">Net CLV</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((item) => (
              <TableRow key={item.id}>
                <TableCell>
                  <Typography variant="body2">{item.eventName}</Typography>
                  <Typography color="text.secondary" variant="caption">
                    {item.league} · {item.startLabel}
                  </Typography>
                </TableCell>
                <TableCell>{item.marketLabel}</TableCell>
                <TableCell align="right">{item.entryAskLabel}</TableCell>
                <TableCell align="right">{item.entryFeeLabel}</TableCell>
                <TableCell align="right">{item.entryRawEdgeLabel}</TableCell>
                <TableCell>{item.statusLabel}</TableCell>
                <TableCell align="right">{item.closeFairLabel}</TableCell>
                <TableCell align="right" sx={{ color: toneColor(item.netClvTone) }}>
                  {item.netClvLabel}
                </TableCell>
              </TableRow>
            ))}
            {view.items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8}>No fee-clearing candidate has been observed in this window.</TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </TableContainer>
      {view.items.length > rows.length ? (
        <Typography color="text.secondary" sx={{ display: "block", mt: 1 }} variant="caption">
          Showing {rows.length} of {view.items.length} candidates (closed evidence first, then newest).
        </Typography>
      ) : null}
    </Paper>
  );
}

function Row({
  label,
  value,
  tone = "neutral"
}: {
  label: string;
  value: string;
  tone?: "positive" | "negative" | "neutral";
}) {
  return (
    <Stack direction="row" sx={{ gap: 2, justifyContent: "space-between" }}>
      <Typography color="text.secondary" variant="body2">
        {label}
      </Typography>
      <Typography sx={{ color: toneColor(tone), textAlign: "right" }} variant="body2">
        {value}
      </Typography>
    </Stack>
  );
}

import {
  Box,
  Chip,
  Divider,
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

import type { MonitoringView } from "@/lib/research/types";

/**
 * Live operational state, straight from the backend `/api/v1/monitoring`. Every value here is
 * formatted from the API response; nothing is recomputed in React. If the API is unreachable the
 * page says so rather than showing invented health.
 */
export function MonitoringPanel({ view }: { view: MonitoringView }) {
  const chipColor =
    view.statusTone === "negative" ? "error" : view.statusTone === "positive" ? "success" : "default";

  return (
    <Paper sx={{ minWidth: 0, borderRadius: 2, p: { xs: 1, sm: 2.25 }, boxShadow: "none" }}>
      <Stack direction="row" sx={{ alignItems: "center", flexWrap: "wrap", gap: 1 }}>
        <Typography variant="h6">Research system</Typography>
        <Chip color={chipColor} label={view.statusLabel} size="small" />
        {view.stale ? <Chip color="error" label="Stale heartbeat" size="small" variant="outlined" /> : null}
      </Stack>

      <Stack spacing={0.5} sx={{ mt: 1.25 }}>
        <Field label="Last success" value={view.lastSuccessLabel} />
        {view.lastFailure ? (
          <Field
            label="Last failure"
            tone="negative"
            value={`${view.lastFailureAtLabel ?? "time unknown"} · ${view.lastFailure}`}
          />
        ) : null}
        <Field label="Heartbeat" value={view.heartbeatLabel} />
        <Field label="Cycles" value={view.cyclesLabel} />
        <Field label="Reported at" value={view.generatedAtLabel} />
      </Stack>

      <Divider sx={{ my: 1.75 }} />

      <Typography variant="subtitle2">Budget this window</Typography>
      <TableContainer sx={{ overflowX: "auto" }}><Table size="small" sx={{ mt: 0.5 }}>
        <TableHead>
          <TableRow>
            <TableCell>Provider</TableCell>
            <TableCell align="right">Spent</TableCell>
            <TableCell align="right">Limit</TableCell>
            <TableCell align="right">Remaining</TableCell>
            <TableCell align="right">Used</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {view.budgetRows.map((row) => (
            <TableRow key={row.provider}>
              <TableCell>{row.provider}</TableCell>
              <TableCell align="right">{row.spent}</TableCell>
              <TableCell align="right">{row.limit}</TableCell>
              <TableCell align="right">{row.remaining}</TableCell>
              <TableCell align="right">{row.usedPercent}%</TableCell>
            </TableRow>
          ))}
          {view.budgetRows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={5}>No budget lines reported.</TableCell>
            </TableRow>
          ) : null}
        </TableBody>
      </Table></TableContainer>
      <Stack spacing={0.5} sx={{ mt: 1 }}>
        <Field label="Window resets" value={view.budgetWindowLabel} />
        <Field label="Windows rolled" value={view.budgetRolloversLabel} />
      </Stack>

      <Divider sx={{ my: 1.75 }} />

      <Typography variant="subtitle2">Latest multi-sport coverage</Typography>
      <Typography color="text.secondary" sx={{ mt: 0.5 }} variant="caption">
        {view.coverageGeneratedAtLabel}
      </Typography>
      <TableContainer sx={{ overflowX: "auto" }}><Table size="small" sx={{ mt: 0.75 }}>
        <TableHead>
          <TableRow>
            <TableCell>League</TableCell>
            <TableCell align="right">Events</TableCell>
            <TableCell align="right">Obs.</TableCell>
            <TableCell align="right">Fresh eligible</TableCell>
            <TableCell align="right">+Net EV</TableCell>
            <TableCell align="right">Paper entries</TableCell>
            <TableCell>Gap / rejections</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {view.coverageRows.map((row) => (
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

      <Divider sx={{ my: 1.75 }} />

      <Typography variant="subtitle2">Offline prospective ledger</Typography>
      {!view.prospectiveInUse ? (
        <Typography color="text.secondary" sx={{ mt: 0.5 }} variant="body2">
          Not in use: the runner does not write this ledger. Paper-trade P&amp;L is on the
          Performance page.
        </Typography>
      ) : (
        <Stack spacing={0.5} sx={{ mt: 0.5 }}>
          {view.paperRows.map((row) => (
            <Field key={row.label} label={row.label} tone={row.tone} value={row.value} />
          ))}
        </Stack>
      )}

      <Typography sx={{ mt: 1.5 }} variant="subtitle2">
        Recent prospective decisions
      </Typography>
      {view.prospectiveDecisions.length === 0 ? (
        <Typography color="text.secondary" sx={{ mt: 0.5 }} variant="body2">
          No prospective decisions have been recorded yet.
        </Typography>
      ) : (
        <Stack spacing={1} sx={{ mt: 0.75 }}>
          {view.prospectiveDecisions.map((decision) => (
            <Box key={decision.id}>
              <Stack direction="row" sx={{ gap: 1, justifyContent: "space-between" }}>
                <Typography variant="body2">{decision.decisionLabel}</Typography>
                <Typography sx={{ fontFamily: "var(--font-mono)" }} variant="body2">
                  {decision.expectedValueLabel}
                </Typography>
              </Stack>
              <Typography color="text.secondary" variant="caption">
                {decision.decidedAtLabel} · {decision.executionLabel} · {decision.reason}
              </Typography>
            </Box>
          ))}
        </Stack>
      )}

      <Typography color="text.secondary" sx={{ mt: 1.25, display: "block" }} variant="caption">
        Paper only. A profitable demo or a short winning sample does not validate an edge, and the
        prospective ledger starts empty — only newly observed data can fill it.
      </Typography>
    </Paper>
  );
}
function Field({
  label,
  value,
  tone
}: {
  label: string;
  value: string;
  tone?: "positive" | "negative" | "neutral";
}) {
  return (
    <Stack direction={{ xs: "column", sm: "row" }} sx={{ gap: 1, justifyContent: "space-between", overflowWrap: "anywhere" }}>
      <Typography color="text.secondary" variant="body2">
        {label}
      </Typography>
      <Typography
        sx={{
          color:
            tone === "negative" ? "error.main" : tone === "positive" ? "success.main" : undefined
        }}
        variant="body2"
      >
        {value}
      </Typography>
    </Stack>
  );
}

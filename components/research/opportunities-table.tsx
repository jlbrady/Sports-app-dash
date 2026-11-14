"use client";

import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import {
  Box,
  Chip,
  Collapse,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  TextField,
  Typography
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { Fragment, useEffect, useMemo, useState } from "react";

import {
  describeMissingObservationHistory,
  defaultOpportunityFilters,
  filterOpportunities,
  formatObservationCount,
  sortOpportunities,
  type OpportunityFilters,
  type OpportunitySortKey
} from "@/lib/research/adapter";
import type { OpportunityView, ResearchDataSource } from "@/lib/research/types";

import { StatusChip } from "@/components/research/status-chip";

const minReturnOptions = [
  { value: "any", label: "Any expected return" },
  { value: "-1", label: "Cost-negative included only" },
  { value: "0", label: "≥ 0% EV" },
  { value: "0.01", label: "≥ 1% EV" },
  { value: "0.02", label: "≥ 2% EV" },
  { value: "0.03", label: "≥ 3% EV" },
  { value: "0.04", label: "≥ 4% EV" }
];

export function OpportunitiesTable({
  opportunities,
  mode
}: {
  opportunities: OpportunityView[];
  mode: "active" | "history";
}) {
  const [sortKey, setSortKey] = useState<OpportunitySortKey>(
    mode === "active" ? "expectedReturn" : "detected"
  );
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const [filters, setFilters] = useState<OpportunityFilters>(defaultOpportunityFilters);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const leagues = useMemo(
    () => Array.from(new Set(opportunities.map((item) => item.league))).sort(),
    [opportunities]
  );
  const sports = useMemo(
    () => Array.from(new Set(opportunities.map((item) => item.sport))).sort(),
    [opportunities]
  );

  const rows = useMemo(() => {
    const scoped = mode === "active" ? opportunities : opportunities;
    const filtered = filterOpportunities(scoped, filters);

    return sortOpportunities(filtered, sortKey, sortDirection);
  }, [opportunities, filters, sortKey, sortDirection, mode]);

  const handleSort = (key: OpportunitySortKey) => {
    if (key === sortKey) {
      setSortDirection((current) => (current === "desc" ? "asc" : "desc"));
      return;
    }

    setSortKey(key);
    setSortDirection("desc");
  };

  return (
    <Paper sx={{ borderRadius: "20px", overflow: "hidden" }}>
      <Stack
        direction={{ xs: "column", lg: "row" }}
        gap={2}
        justifyContent="space-between"
        sx={{ p: 2.25 }}
      >
        <Box>
          <Typography color="text.secondary" variant="overline">
            {mode === "active" ? "Active opportunities" : "Historical opportunities"}
          </Typography>
          <Typography sx={{ mt: 0.4 }} variant="h6">
            {rows.length} of {opportunities.length} shown
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.75, maxWidth: 620 }} variant="body2">
            Expected return is the backend&apos;s net-per-$1-payout estimate after fees and
            allowances. A row can show a positive raw edge and still carry a negative expected
            return once fees, rounding and allowances are applied — that is the backend&apos;s
            semantics, not a display error, so cost-negative rows are shown by default.
          </Typography>
        </Box>

        <Stack direction={{ xs: "column", sm: "row" }} gap={1.5} sx={{ alignSelf: { lg: "flex-start" } }}>
          <TextField
            label="Sport"
            onChange={(event) =>
              setFilters((current) => ({ ...current, sport: event.target.value }))
            }
            select
            size="small"
            sx={{ minWidth: 150 }}
            value={filters.sport}
          >
            <MenuItem value="ALL">All sports</MenuItem>
            {sports.map((sport) => (
              <MenuItem key={sport} value={sport}>
                {sport}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="League"
            onChange={(event) =>
              setFilters((current) => ({ ...current, league: event.target.value }))
            }
            select
            size="small"
            sx={{ minWidth: 150 }}
            value={filters.league}
          >
            <MenuItem value="ALL">All leagues</MenuItem>
            {leagues.map((league) => (
              <MenuItem key={league} value={league}>
                {league}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            label="Minimum EV"
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                minExpectedReturn:
                  event.target.value === "any"
                    ? null
                    : event.target.value === "-1"
                      ? Number.NEGATIVE_INFINITY
                      : Number(event.target.value)
              }))
            }
            select
            size="small"
            sx={{ minWidth: 180 }}
            value={
              filters.minExpectedReturn === null
                ? "any"
                : filters.minExpectedReturn === Number.NEGATIVE_INFINITY
                  ? "-1"
                  : String(filters.minExpectedReturn)
            }
          >
            {minReturnOptions.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            label="Status"
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                status: event.target.value as OpportunityFilters["status"]
              }))
            }
            select
            size="small"
            sx={{ minWidth: 150 }}
            value={filters.status}
          >
            <MenuItem value="ALL">All statuses</MenuItem>
            <MenuItem value="active">Active</MenuItem>
            <MenuItem value="expired">Expired</MenuItem>
            <MenuItem value="event_started">Event started</MenuItem>
            <MenuItem value="settled">Settled</MenuItem>
            <MenuItem value="invalidated">Invalidated</MenuItem>
          </TextField>
        </Stack>
      </Stack>

      <TableContainer sx={{ maxHeight: 720 }}>
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell />
              <TableCell>
                <TableSortLabel
                  active={sortKey === "event"}
                  direction={sortKey === "event" ? sortDirection : "asc"}
                  onClick={() => handleSort("event")}
                >
                  Event
                </TableSortLabel>
              </TableCell>
              <TableCell>Market</TableCell>
              <TableCell>Selection</TableCell>
              <TableCell align="right">Market price</TableCell>
              <TableCell align="right">Fair prob.</TableCell>
              <TableCell align="right">
                <TableSortLabel
                  active={sortKey === "edge"}
                  direction={sortKey === "edge" ? sortDirection : "asc"}
                  onClick={() => handleSort("edge")}
                >
                  Edge
                </TableSortLabel>
              </TableCell>
              <TableCell align="right">
                <TableSortLabel
                  active={sortKey === "expectedReturn"}
                  direction={sortKey === "expectedReturn" ? sortDirection : "asc"}
                  onClick={() => handleSort("expectedReturn")}
                >
                  Expected return
                </TableSortLabel>
              </TableCell>
              <TableCell>
                <TableSortLabel
                  active={sortKey === "detected"}
                  direction={sortKey === "detected" ? sortDirection : "asc"}
                  onClick={() => handleSort("detected")}
                >
                  Last detected
                </TableSortLabel>
              </TableCell>
              <TableCell>Status</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={10} sx={{ py: 4, textAlign: "center" }}>
                  <Typography color="text.secondary" variant="body2">
                    No opportunities match these filters.
                  </Typography>
                </TableCell>
              </TableRow>
            ) : null}

            {rows.map((row) => {
              const expanded = expandedId === row.id;

              return (
                <Fragment key={row.id}>
                  <TableRow hover sx={{ "& > *": { borderBottom: "unset" } }}>
                    <TableCell padding="checkbox">
                      <IconButton
                        aria-label={expanded ? `Collapse ${row.eventName}` : `Expand ${row.eventName}`}
                        onClick={() => setExpandedId(expanded ? null : row.id)}
                        size="small"
                        sx={{
                          transform: expanded ? "rotate(180deg)" : "none",
                          transition: "transform 150ms ease"
                        }}
                      >
                        <ExpandMoreRoundedIcon fontSize="small" />
                      </IconButton>
                    </TableCell>
                    <TableCell sx={{ minWidth: 220 }}>
                      <Typography variant="body2">{row.eventName}</Typography>
                      <Typography color="text.secondary" variant="caption">
                        {row.league} · {row.startsAtEt}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{row.marketLabel}</Typography>
                      <Typography color="text.secondary" variant="caption">
                        {row.modelLabel}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{row.selectionLabel}</Typography>
                      <Chip
                        color={row.environment === "synthetic" ? "warning" : "default"}
                        label={row.environmentLabel}
                        size="small"
                        sx={{ mt: 0.5 }}
                        variant="outlined"
                      />
                    </TableCell>
                    <TableCell align="right" sx={{ fontFamily: "var(--font-mono)" }}>
                      {row.marketPricePercent}
                    </TableCell>
                    <TableCell align="right" sx={{ fontFamily: "var(--font-mono)" }}>
                      {row.fairProbabilityPercent}
                    </TableCell>
                    <TableCell align="right" sx={{ fontFamily: "var(--font-mono)" }}>
                      {row.edgePoints}
                    </TableCell>
                    <TableCell
                      align="right"
                      sx={{
                        color:
                          (row.expectedReturn ?? 0) > 0
                            ? "success.main"
                            : (row.expectedReturn ?? 0) < 0
                              ? "error.main"
                              : "text.primary",
                        fontFamily: "var(--font-mono)"
                      }}
                    >
                      {row.expectedReturnPercent}
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">Quote {row.quoteObservedAtEt}</Typography>
                      <Typography color="text.secondary" variant="caption">
                        {row.quoteSource} · {row.quoteAge}
                      </Typography>
                      <Typography
                        color="text.secondary"
                        sx={{ display: "block" }}
                        variant="caption"
                      >
                        Detected {row.detectedAtEt}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <StatusChip label={row.statusLabel} tone={row.statusTone} />
                      {row.statusReason ? (
                        <Typography
                          color="text.secondary"
                          sx={{ display: "block", maxWidth: 220, mt: 0.5 }}
                          variant="caption"
                        >
                          {row.statusReason}
                        </Typography>
                      ) : null}
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell colSpan={10} sx={{ p: 0 }}>
                      <Collapse in={expanded} timeout="auto" unmountOnExit>
                        <ObservationTimeline row={row} />
                      </Collapse>
                    </TableCell>
                  </TableRow>
                </Fragment>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  );
}

function ObservationTimeline({ row }: { row: OpportunityView }) {
  const [observations, setObservations] = useState(row.observations);
  const [loading, setLoading] = useState(row.observations.length === 0);
  const [error, setError] = useState<string | null>(null);
  const [source, setSource] = useState<ResearchDataSource | null>(null);

  useEffect(() => {
    if (row.observations.length > 0) {
      setObservations(row.observations);
      setLoading(false);
      setError(null);
      setSource(null);
      return;
    }

    const controller = new AbortController();

    setLoading(true);
    setError(null);

    fetch(
      `/api/research/opportunities/${encodeURIComponent(row.id)}/observations`,
      { signal: controller.signal }
    )
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`observation request returned ${response.status}`);
        }

        const payload = (await response.json()) as {
          items?: unknown;
          error?: string | null;
          source?: string | null;
        };

        if (!Array.isArray(payload.items)) {
          throw new Error("observation response is missing its items array");
        }

        setObservations(payload.items as OpportunityView["observations"]);
        setError(payload.error ?? null);
        setSource(
          payload.source === "fixtures" || payload.source === "python-api" ? payload.source : null
        );
      })
      .catch((reason) => {
        if (reason instanceof Error && reason.name === "AbortError") {
          return;
        }

        setError(reason instanceof Error ? reason.message : "observation request failed");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [row.id, row.observations]);

  return (
    <Box
      sx={{
        backgroundColor: alpha("#3a4a60", 0.04),
        borderTop: `1px solid ${alpha("#243040", 0.08)}`,
        p: 2
      }}
    >
      <Stack alignItems="center" direction="row" gap={1} sx={{ flexWrap: "wrap" }}>
        <Typography variant="subtitle2">Observation history</Typography>
        <Chip label={formatObservationCount(row.observationCount)} size="small" variant="outlined" />
        <Chip label={row.environment} size="small" variant="outlined" />
      </Stack>

      {loading ? (
        <Typography color="text.secondary" sx={{ mt: 1 }} variant="body2">
          Loading observation history…
        </Typography>
      ) : observations.length === 0 ? (
        <Typography color="text.secondary" sx={{ mt: 1 }} variant="body2">
          {describeMissingObservationHistory({
            observationCount: row.observationCount,
            source,
            error
          })}
        </Typography>
      ) : (
        <>
          {error ? (
            <Typography color="warning.main" sx={{ mt: 1 }} variant="body2">
              Live observation history failed ({error}); showing the fallback history.
            </Typography>
          ) : null}
          <Table size="small" sx={{ mt: 1 }}>
            <TableHead>
              <TableRow>
                <TableCell>Observed</TableCell>
                <TableCell>Source</TableCell>
                <TableCell align="right">Market price</TableCell>
                <TableCell align="right">Fair prob.</TableCell>
                <TableCell align="right">Edge</TableCell>
                <TableCell align="right">Expected return</TableCell>
                <TableCell>Quote age</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {observations.map((observation) => (
                <TableRow key={observation.id}>
                  <TableCell>{observation.observedAtEt}</TableCell>
                  <TableCell>{observation.source}</TableCell>
                  <TableCell align="right" sx={{ fontFamily: "var(--font-mono)" }}>
                    {observation.marketPricePercent}
                  </TableCell>
                  <TableCell align="right" sx={{ fontFamily: "var(--font-mono)" }}>
                    {observation.fairProbabilityPercent}
                  </TableCell>
                  <TableCell align="right" sx={{ fontFamily: "var(--font-mono)" }}>
                    {observation.edgePoints}
                  </TableCell>
                  <TableCell align="right" sx={{ fontFamily: "var(--font-mono)" }}>
                    {observation.expectedReturnPercent}
                  </TableCell>
                  <TableCell>{observation.quoteAge}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </>
      )}
    </Box>
  );
}

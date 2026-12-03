"use client";

import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import {
  Box,
  Chip,
  Collapse,
  IconButton,
  MenuItem,
  Button,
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
import { SortableHeader, useTableSort } from "@/components/sortable";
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
import { SourceNotice } from "@/components/research/source-notice";
import { ageMs, formatAge, isDelayed, type SourceStatus } from "@/lib/research/freshness";
import { useNow } from "@/lib/research/use-now";

const minReturnOptions = [
  { value: "any", label: "Any EV" },
  { value: "0.000001", label: "EV > 0 (would trade)" },
  { value: "0.005", label: "EV ≥ 0.5¢" },
  { value: "0.01", label: "EV ≥ 1¢" },
  { value: "0.02", label: "EV ≥ 2¢" }
];

const PAGE = 50;

export function OpportunitiesTable({
  opportunities,
  mode,
  total,
  freshness
}: {
  opportunities: OpportunityView[];
  mode: "active" | "history";
  /** Rows the API holds (envelope `total`); may exceed the rows loaded. */
  total?: number;
  /** How old these rows are: late rows get a notice and muted quote ages. */
  freshness?: SourceStatus;
}) {
  const now = useNow(5_000);
  const late = freshness ? isDelayed(freshness, now) : false;
  const lateAge = late && freshness ? ageMs(freshness.fetchedAt, now) : null;
  const [visible, setVisible] = useState(PAGE);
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
    <Paper sx={{ minWidth: 0, overflow: "hidden" }}>
      {late ? (
        <Box sx={{ px: { xs: 2, md: 2.5 }, pt: 1.5 }}>
          <SourceNotice status={freshness} />
        </Box>
      ) : null}
      <Stack
        direction="column"
        gap={1.5}
        justifyContent="space-between"
        sx={{ borderBottom: 1, borderColor: "divider", px: { xs: 2, md: 2.5 }, py: 1.75 }}
      >
        <Box>
          <Typography component="h2" sx={{ fontWeight: 600 }} variant="subtitle1">
            {mode === "active" ? "Active opportunities" : "Completed opportunities"} (
            {rows.length === (total ?? opportunities.length)
              ? rows.length
              : `${rows.length} of ${total ?? opportunities.length}`}
            )
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.25 }} variant="body2">
            Prices and EV in cents per $1-payout contract. EV after fee = fair − ask − fee at the $10 paper size.
            Expand a row for its price history.
          </Typography>
        </Box>

        <Stack
          direction={{ xs: "column", sm: "row" }}
          gap={1.5}
          useFlexGap
          sx={{ alignItems: { xs: "stretch", sm: "center" }, flexWrap: "wrap" }}
        >
          <TextField
            label="Sport"
            onChange={(event) =>
              setFilters((current) => ({ ...current, sport: event.target.value }))
            }
            select
            size="small"
            sx={{ minWidth: { xs: 0, sm: 150 }, width: { xs: "100%", sm: "auto" } }}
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
            sx={{ minWidth: { xs: 0, sm: 150 }, width: { xs: "100%", sm: "auto" } }}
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
            sx={{ minWidth: { xs: 0, sm: 180 }, width: { xs: "100%", sm: "auto" } }}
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
            sx={{ minWidth: { xs: 0, sm: 150 }, width: { xs: "100%", sm: "auto" } }}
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

      <TableContainer
        sx={{
          maxHeight: 720,
          maxWidth: "100%",
          overflowX: "auto",
          overscrollBehaviorX: "contain"
        }}
      >
        <Table aria-label="Opportunities. Scroll horizontally for all columns." size="small" stickyHeader>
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
              <TableCell>
                <TableSortLabel
                  active={sortKey === "market"}
                  direction={sortKey === "market" ? sortDirection : "asc"}
                  onClick={() => handleSort("market")}
                >
                  Market
                </TableSortLabel>
              </TableCell>
              <TableCell>
                <TableSortLabel
                  active={sortKey === "book"}
                  direction={sortKey === "book" ? sortDirection : "asc"}
                  onClick={() => handleSort("book")}
                >
                  Book
                </TableSortLabel>
              </TableCell>
              <TableCell>
                <TableSortLabel
                  active={sortKey === "selection"}
                  direction={sortKey === "selection" ? sortDirection : "asc"}
                  onClick={() => handleSort("selection")}
                >
                  Selection
                </TableSortLabel>
              </TableCell>
              <TableCell align="right">
                <TableSortLabel
                  active={sortKey === "ask"}
                  direction={sortKey === "ask" ? sortDirection : "asc"}
                  onClick={() => handleSort("ask")}
                >
                  Ask
                </TableSortLabel>
              </TableCell>
              <TableCell align="right">
                <TableSortLabel
                  active={sortKey === "fair"}
                  direction={sortKey === "fair" ? sortDirection : "asc"}
                  onClick={() => handleSort("fair")}
                >
                  Fair
                </TableSortLabel>
              </TableCell>
              <TableCell align="right">
                <TableSortLabel
                  active={sortKey === "edge"}
                  direction={sortKey === "edge" ? sortDirection : "asc"}
                  onClick={() => handleSort("edge")}
                >
                  Raw edge
                </TableSortLabel>
              </TableCell>
              <TableCell align="right">
                <TableSortLabel
                  active={sortKey === "expectedReturn"}
                  direction={sortKey === "expectedReturn" ? sortDirection : "asc"}
                  onClick={() => handleSort("expectedReturn")}
                >
                  EV after fee
                </TableSortLabel>
              </TableCell>
              <TableCell>
                <TableSortLabel
                  active={sortKey === "detected"}
                  direction={sortKey === "detected" ? sortDirection : "asc"}
                  onClick={() => handleSort("detected")}
                >
                  Last quote
                </TableSortLabel>
              </TableCell>
              <TableCell>
                <TableSortLabel
                  active={sortKey === "status"}
                  direction={sortKey === "status" ? sortDirection : "asc"}
                  onClick={() => handleSort("status")}
                >
                  Status
                </TableSortLabel>
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={11} sx={{ py: 4, textAlign: "center" }}>
                  <Typography color="text.secondary" variant="body2">
                    No opportunities match these filters.
                  </Typography>
                </TableCell>
              </TableRow>
            ) : null}

            {rows.slice(0, visible).map((row) => {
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
                      <Typography sx={{ fontWeight: 600 }} variant="body2">{row.eventName}</Typography>
                      <Typography color="text.secondary" variant="caption">
                        {row.league} · {row.startsAtEt}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography sx={{ whiteSpace: "nowrap" }} variant="body2">{row.marketLabel}</Typography>

                    </TableCell>
                    <TableCell>
                      <Chip label={row.bookLabel} size="small" variant="outlined" />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{row.selectionLabel}</Typography>
                    </TableCell>
                    <TableCell align="right">{row.marketPriceCents}</TableCell>
                    <TableCell align="right" sx={{ }}>
                      {row.fairProbabilityCents}
                    </TableCell>
                    <TableCell align="right" sx={{ }}>
                      {row.edgeCents}
                    </TableCell>
                    <TableCell
                      align="right"
                      sx={{
                        color: !row.referenceValid
                          ? "text.disabled"
                          : (row.expectedReturn ?? 0) > 0
                            ? "success.main"
                            : (row.expectedReturn ?? 0) < 0
                              ? "error.main"
                              : "text.primary",
                        fontWeight: 600,
                        whiteSpace: "nowrap"
                      }}
                    >
                      {row.expectedReturnCents}
                    </TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      <Typography sx={late ? { color: "text.disabled" } : undefined} variant="body2">
                        {row.quoteObservedAtEt}
                      </Typography>
                      <Typography
                        color={late ? "text.disabled" : "text.secondary"}
                        suppressHydrationWarning
                        variant="caption"
                      >
                        Quote {row.quoteAge}
                        {lateAge !== null ? ` · as of ${formatAge(lateAge)} ago` : ""}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      {row.referenceValid ? (
                        <StatusChip label={row.statusLabel} tone={row.statusTone} />
                      ) : (
                        <Chip
                          color="warning"
                          label="Stale reference"
                          size="small"
                          title="Pinnacle's price for this line is not current, so the fair value and edge are not tradeable."
                          variant="outlined"
                        />
                      )}

                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell colSpan={11} sx={{ p: 0 }}>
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
      {rows.length > visible ? (
        <Stack alignItems="center" direction="row" justifyContent="space-between" sx={{ borderTop: 1, borderColor: "divider", px: 2.5, py: 1.25 }}>
          <Typography color="text.secondary" variant="caption">
            Showing {visible} of {rows.length}
          </Typography>
          <Button onClick={() => setVisible((current) => current + PAGE)} size="small" variant="outlined">
            Show {Math.min(PAGE, rows.length - visible)} more
          </Button>
        </Stack>
      ) : null}
      {total !== undefined && total > opportunities.length ? (
        <Typography color="text.secondary" sx={{ display: "block", px: 2.5, py: 1 }} variant="caption">
          Only the newest {opportunities.length} of {total} are loaded.
        </Typography>
      ) : null}
    </Paper>
  );
}
function ObservationTimeline({ row }: { row: OpportunityView }) {
  const [observations, setObservations] = useState(row.observations);
  const { rows: sortedObservations, sort, onSort } = useTableSort(observations, {
    observed: (o) => Date.parse(o.observedAtIso),
    source: (o) => o.source,
    price: (o) => o.marketPricePercent,
    fair: (o) => o.fairProbabilityPercent,
    edge: (o) => o.edgePoints,
    return: (o) => o.expectedReturnPercent,
    age: (o) => o.quoteAge
  }, { key: "observed", direction: "desc" });
  const head = { sort, onSort };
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
          payload.source === "python-api" || payload.source === "stale" || payload.source === "unavailable"
            ? payload.source
            : null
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
    // Background refreshes create new row objects; refetch only when the row itself changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [row.id]);

  return (
    <Box
      sx={{
        backgroundColor: alpha("#3a4a60", 0.04),
        borderTop: `1px solid ${alpha("#1b2533", 0.08)}`,
        p: 2
      }}
    >
      <Stack alignItems="center" direction="row" gap={1} sx={{ flexWrap: "wrap" }}>
        <Typography variant="subtitle2">Observation history</Typography>
        <Chip label={formatObservationCount(row.observationCount)} size="small" variant="outlined" />
        <Chip label={row.environment} size="small" variant="outlined" />
      </Stack>

      <Typography color="text.secondary" variant="body2" sx={{ mt: 1 }}>
        {row.modelLabel} · {row.statusReason ?? row.statusLabel}
      </Typography>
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
                <SortableHeader id="observed" {...head}>Observed</SortableHeader>
                <SortableHeader id="source" {...head}>Source</SortableHeader>
                <SortableHeader align="right" id="price" {...head}>Market price</SortableHeader>
                <SortableHeader align="right" id="fair" {...head}>Fair prob.</SortableHeader>
                <SortableHeader align="right" id="edge" {...head}>Edge</SortableHeader>
                <SortableHeader align="right" id="return" {...head}>Expected return</SortableHeader>
                <SortableHeader id="age" {...head}>Quote age</SortableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {sortedObservations.map((observation) => (
                <TableRow key={observation.id}>
                  <TableCell>{observation.observedAtEt}</TableCell>
                  <TableCell>{observation.source}</TableCell>
                  <TableCell align="right" sx={{ }}>
                    {observation.marketPricePercent}
                  </TableCell>
                  <TableCell align="right" sx={{ }}>
                    {observation.fairProbabilityPercent}
                  </TableCell>
                  <TableCell align="right" sx={{ }}>
                    {observation.edgePoints}
                  </TableCell>
                  <TableCell align="right" sx={{ }}>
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


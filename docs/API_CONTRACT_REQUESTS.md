# Frontend contract requests → Python research backend

> **Status 2026-09-18: all eight requests answered by the backend.** R-1, R-2, R-4, R-5, R-8 were
> accepted; R-3 was accepted with a flat representation (`best_probability_edge`,
> `best_expected_return`, `best_observed_at`); R-6 was accepted for the window/buckets with the
> canonical names `realized_net_pnl` / `total_staked` / `realized_return_fraction` plus
> `bucket_end` and `incremental_net_pnl`; R-7 was replaced by a backend-computed `selection_label`
> while `selection` stays the canonical token. The frontend has been updated to those names and
> verified against the running local API (see `docs/INTEGRATION_STATUS.md`). The original requests
> are retained below as the record of what was asked and why.
>
> **Frontend follow-through (2026-09-18):** `PerformanceSummaryDto.since` / `.until` now tolerate
> `null`; expanded opportunity rows load the R-8 endpoint through a server-side proxy instead of
> expecting an embedded history; and the backend conformance gate reports 154 fields, 0 drift and
> 0 nullability risks.

Owner: SillySportsDash (presentation layer).
Backend contract of record: `novig-fair-value-research/docs/PERSISTENCE_AND_API_SPEC.md` (v1)
and the in-progress `src/nfr/api` FastAPI surface (OpenAPI to be exported to `api/openapi.json`).

These are **product requirements, not schema instructions**. The backend owns quantitative
semantics; each request is classified ACCEPT / CLIENT-DERIVED / REPLACE / DEFER on the backend
side and recorded in the backend's `docs/DECISION_LOG.md`.

Status legend: `open` (awaiting backend answer), `client-derived` (frontend can compute it from
contract data), `closed` (answered in the contract).

---

## R-1 — Embedded event + market summary on opportunity list rows

```text
Need:
event.display_name, event.sport, event.league, event.home_participant,
event.away_participant, event.scheduled_start, market.market_type, market.period,
market.strike, market.is_live, market.venue_ticker, market.yes_side

Why the UI needs it:
The Active Opportunities and Historical Opportunities tables are event-centric: every row shows
event, league/sport, market, selection and detection time. If /opportunities returns only
event_id/market_id, rendering one page of 50 rows requires 100 extra requests.

Proposed meaning:
Either embed a compact event/market summary object per opportunity row, or support
`expand=event,market` (and `expand=latest_observation`) on the read endpoints.

Example:
{ "opportunity_id": "opp_...", "selection": "YES",
  "event": {"display_name": "UTEP Miners at Michigan Wolverines", "sport": "football",
            "league": "NCAAF", "home_participant": "Michigan Wolverines",
            "away_participant": "UTEP Miners", "scheduled_start": "2026-09-19T19:30:00Z",
            "state": "scheduled"},
  "market": {"market_type": "MONEY", "period": "full", "strike": null, "is_live": false,
             "venue": "kalshi", "venue_ticker": "KX..."} }

Required or optional:
Required for the table as designed. Optional-but-fine alternative: the frontend fetches
/markets/{market_id} per row with caching (worse UX, more load).

Current fixture/workaround:
Fixtures embed `event` and `market` objects on each opportunity and trade row.
```

## R-2 — Latest observation attached to active opportunities

```text
Need:
market_price, market_implied_probability, fair_probability, fair_price, probability_edge,
expected_return, observed_at, quote_age_seconds, book_state, available_liquidity
for the most recent observation of each active opportunity

Why the UI needs it:
An active opportunity row must show current market price, fair probability, edge and EV, plus
how stale the quote is. Without it, the frontend repeats the N+1 fetch problem of R-1.

Proposed meaning:
`latest_observation` object on opportunity rows (the observation with the greatest `observed_at`
for that opportunity), or `expand=latest_observation`.

Example:
"latest_observation": {"observed_at": "2026-09-18T02:15:04Z",
  "market_price": 0.42, "market_implied_probability": 0.42,
  "fair_probability": 0.4695, "probability_edge": 0.0495,
  "expected_return": 0.0412, "quote_age_seconds": 63.5, "book_state": "ok"}

Required or optional:
Required for the active-opportunities table. If omitted, the frontend will show opportunity
identity only and mark prices as "not provided".

Current fixture/workaround:
Fixtures carry a `latest_observation` object per active opportunity.
```

## R-3 — Peak / best edge over an opportunity's lifetime

```text
Need:
best_observed_expected_return (and optionally best_observed_probability_edge + the timestamp
of the best observation)

Why the UI needs it:
The historical opportunity detail view should show the strongest estimated edge seen during the
opportunity's lifetime, not just the first or last one.

Proposed meaning:
Backend-computed maximum of `expected_return` across the opportunity's observations, with the
`observed_at` of that observation. Alternative: the frontend fetches
/opportunities/{id}/observations and derives the max locally (fine for a detail view, expensive
for list views).

Example:
"best_observed": {"expected_return": 0.0871, "probability_edge": 0.1120,
                  "observed_at": "2026-09-17T22:41:00Z"}

Required or optional:
Optional. Frontend can derive it from observation history for a single opportunity.
Question for the backend: expose it as a derived field, or keep the frontend deriving it?

Current fixture/workaround:
Fixture derives it client-side from the fixture observation history (documented as
client-derived, not invented backend data).
```

## R-4 — Explicit lifecycle reason for non-active opportunities

```text
Need:
A human-readable reason for `expired`, `invalidated`, `event_started` and `settled`
opportunities (e.g. "quote stale > 90s", "market moved below threshold", "event started").

Why the UI needs it:
The history table and detail view must explain why an opportunity stopped qualifying. Showing
the raw enum alone is honest but not useful.

Proposed meaning:
Optional `status_reason` (short string, backend-authored) and/or documented enum semantics that
the frontend is allowed to translate. Confidence-style fields (e.g. loss_model_confidence,
research_decision) may be enough if the backend documents their meaning for display.

Example:
"current_status": "expired", "status_reason": "last qualifying observation 14m before expiry"

Required or optional:
Optional; without it the UI shows the enum mapped to neutral copy.

Current fixture/workaround:
Fixture carries an explicit `status_reason` string and the UI labels it as synthetic.
```

## R-5 — Health/freshness fields for the "data source" panel

```text
Need:
/api/v1/health payload fields: status, database_reachable, schema_version,
data_environment (live|synthetic), last_ingest_at per source (at least owls_insight and kalshi),
counts (opportunities/trades) if cheap.

Why the UI needs it:
The research section shows a "system status" panel so a user can tell whether the dashboard is
on fixtures, on a live backend, and how fresh the ingested data is. Without it the frontend
cannot distinguish "no opportunities" from "ingest is broken".

Proposed meaning:
Small JSON object; no credentials, no storage-internal fields.

Example:
{"status":"ok","schema_version":"2026-09-18-v1","data_environment":"synthetic",
 "last_ingest_at":{"owls_insight":"2026-09-18T02:10:00Z","kalshi":"2026-09-18T02:12:00Z"}}

Required or optional:
Optional for v1 (the frontend falls back to a fixtures/live badge), valuable for operations.

Current fixture/workaround:
Fixture provides a synthetic health object used only for presentation.
```

## R-6 — Performance summary completeness

```text
Need:
/performance/summary: total_net_pnl, total_stake, return_fraction, open_trades, won/lost/push/void
counts, and the window (since/until) it covers. /performance/series: per-point cumulative value
and the bucket boundaries.

Why the UI needs it:
The KPI row shows total simulated P&L, return %, open/closed counts; the chart shows a cumulative
series. Counts are technically derivable from /trades, but that turns a summary call into a
paging exercise.

Proposed meaning:
Backend-computed aggregates (backend remains authoritative for P&L maths). Explicitly state
whether the series is cumulative or incremental per bucket.

Example:
{"total_net_pnl": 412.35, "total_stake": 5000.0, "return_fraction": 0.08247,
 "open_trades": 6, "won": 11, "lost": 7, "push": 1, "void": 0,
 "since": "2026-08-01T00:00:00Z", "until": "2026-09-18T00:00:00Z"}

Required or optional:
Required for the KPI row to be a single call; otherwise the frontend derives counts from /trades.

Current fixture/workaround:
Fixture supplies the aggregate shape used by the KPI row and the series chart.
```

## R-7 — Selection display semantics

```text
Need:
Confirmation of what `selection` contains for non-binary markets (e.g. SPREAD/TOTAL): a display
label ("YES"/"NO", "Over 48.5") vs an internal token.

Why the UI needs it:
The selection column is user-facing. If `selection` is an internal token the frontend needs a
documented mapping (e.g. yes_side + strike) instead of guessing.

Proposed meaning:
Document `selection` as display-ready, or expose `selection_label`.

Example:
"selection": "YES", "market_type": "TOTAL", "strike": "48.5" → UI renders "Over 48.5 (YES)".

Required or optional:
Required (documentation only if `selection` is already display-ready).

Current fixture/workaround:
Fixture uses "YES"/"NO" and documents the assumption.
```

## R-8 — Census observations must stay out of opportunity history

```text
Need:
Confirmation that /opportunities/{id}/observations only returns observations attached to that
opportunity (never census rows with opportunity_id = null), and whether a future
/observations or /markets/{id}/observations endpoint is intended for the census view.

Why the UI needs it:
The history tab shows per-opportunity observation timelines. Census rows (no opportunity) would
misrepresent an opportunity's life.

Proposed meaning:
Keep the opportunity-scoped endpoint scoped; expose census rows only via market-scoped reads.

Example:
GET /opportunities/opp_abc/observations → items[] where every row has opportunity_id = opp_abc.

Required or optional:
Required as a documented guarantee (no new field needed).

Current fixture/workaround:
Fixture observation histories only contain attached observations.
```

---

## Requests deliberately NOT made

- **Probability scaling.** The contract states decimals in `[0,1]`; the frontend multiplies by 100
  for display. No change requested.
- **P&L re-derivation.** The contract returns `gross_pnl`/`net_pnl`/`payout`/`return_fraction`;
  the frontend never re-derives them. No change requested.
- **Timestamp format.** UTC ISO-8601 with `Z` is already specified; the frontend renders ET.
- **Sorting parameters.** Client-side sorting/filtering of a page is acceptable for v1; if the
  dataset grows, a `sort=` parameter would become a request.

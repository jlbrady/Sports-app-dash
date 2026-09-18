# Brief — `/research` section (research_section agent)

Repo: `/home/james-brady/projects/silly-sports-dash/Sports-app-dash`
(Next.js 16 App Router, React 19, MUI 7.3, TypeScript strict, Vitest). Read `AGENTS.md` and
`docs/AGENT_CONTEXT.md` first (especially "Styling and visual system", "API / backend boundaries",
"Future Python API integration").

## Your exclusive file ownership

Create/edit only these; other agents work in parallel:

- `app/research/**` (route: `layout.tsx`, `page.tsx`, nested tab pages)
- `components/research/**`
- `lib/research/**`
- `tests/research-*.test.ts`
- `docs/EV_API_INTEGRATION.md`

Do **not** edit: `app/layout.tsx`, `app/page.tsx`, `app/api/**`, `components/app-header.tsx`,
`components/dashboard-shell.tsx`, `components/team-card.tsx`, `theme.ts`, `lib/sports/**`,
`config/**`, `docs/AGENT_CONTEXT.md`, `docs/DATA_SOURCES.md`, `docs/API_CONTRACT_REQUESTS.md`,
`docs/INTEGRATION_STATUS.md`.

## Deliverable

A polished, API-ready research section at `/research`, driven by deterministic fixtures that plug
into the same boundary the live Python API will use.

## Convergence directive (mandatory)

The Python backend is real and being built in parallel at
`/home/james-brady/projects/novig-fair-value-research`. Read:

- `docs/PERSISTENCE_AND_API_SPEC.md` — frozen v1 contract (tables, units, enums, endpoints)
- `docs/INTEGRATION_STATUS.md` — their status (HTTP API not implemented yet; `src/nfr/api` in
  progress; OpenAPI will be exported to `api/openapi.json`; deterministic seed planned)

It is authoritative for quantitative semantics. Do **not** redefine fair probability, edge, EV,
opportunity state, trade state, settlement or P&L.

## Authoritative contract (exact field names and units)

Endpoints: `GET /api/v1/health`, `/opportunities` (filters: status, sport, league, market_type,
is_live, min_expected_value, detected_after, detected_before, environment, limit, offset),
`/opportunities/{opportunity_id}` (`observation_limit`, `observation_offset`),
`/opportunities/{opportunity_id}/observations`, `/markets/{market_id}`,
`/markets/{market_id}/observations`, `/trades` (status, sport, event_id, opened_after,
opened_before, environment, limit, offset), `/trades/{demo_trade_id}`,
`/performance/summary` (strategy_id, environment), `/performance/series` (strategy_id,
environment, since, bucket = day|hour), plus `GET /openapi.json` and `GET /docs`.

List envelope: `{ "items": [...], "total": n, "limit": l, "offset": o }`; default limit 50, max
200; `environment` defaults to `live`.

- **Opportunity**: opportunity_id, event_id, market_id, selection, model_id, model_version,
  first_detected_at, last_detected_at, last_qualifying_at, current_status ∈ {active, expired,
  event_started, settled, invalidated}, data_environment.
- **Observation**: observation_id, market_id, selection, opportunity_id (NULLABLE — census rows),
  observed_at, ingested_at, source, source_market_id, market_price, market_odds_decimal,
  market_implied_probability, fair_price, fair_probability, probability_edge, expected_return,
  raw_edge, net_edge, fee_per_contract, allowances, available_liquidity, evaluated_quantity,
  decision, research_decision, settlement_basis, loss_model_confidence, quote_age_seconds,
  book_state, raw_record_id, data_environment.
- **Demo trade**: demo_trade_id, opportunity_id, event_id, market_id, selection, strategy_id,
  strategy_version, status ∈ {open, won, lost, push, void, closed}, opened_at, closed_at, stake,
  quantity, entry_price, entry_fair_probability, entry_probability_edge, entry_expected_return,
  entry_fee_per_contract, settlement_price, payout, gross_pnl, net_pnl, return_fraction,
  is_simulated, data_environment.
- **Event/market display fields**: event.display_name, sport, league, home_participant,
  away_participant, scheduled_start, state; market.market_type ∈ {MONEY, SPREAD, TOTAL}, period,
  strike, is_live, venue, venue_ticker, yes_side.

Units: probabilities are decimals in `[0,1]` (`probability_edge = 0.034` = 3.4 percentage points).
`expected_return` is net per $1 payout after fees and allowances — the value the UI labels "EV".
`market_price` ∈ (0,1) equals `market_implied_probability` for Kalshi binaries. Timestamps are UTC
ISO-8601 with `Z` (render in ET). `gross_pnl` / `net_pnl` / `payout` / `return_fraction` are
backend-computed; the frontend never re-derives them.

## Required architecture (strict layering)

```
lib/research/types.ts    API DTOs (contract field names) + UI/view models
lib/research/client.ts   server-side HTTP client: `${RESEARCH_API_BASE_URL}/api/v1/...`,
                         envelope parsing, limit/offset, timeouts; never called from the browser
lib/research/adapter.ts  pure DTO → view-model mapping (percentage strings, ET formatting, labels,
                         sorting/filtering helpers)
lib/research/fixtures.ts deterministic API-shaped fixtures (same envelope and field names)
lib/research/service.ts  chooses fixtures vs live API via `getResearchDataSource()`
                         ("fixtures" | "python-api"); exports getActiveOpportunities,
                         getHistoricalOpportunities, getOpportunityDetail, getDemoTrades,
                         getPerformanceSummary, getPerformanceSeries, getHealth
app/research/**          async server components → pass view models to client components
components/research/**   MUI client components: tables, filters, chips, KPI panels, SVG chart
```

`RESEARCH_API_BASE_URL` is server-only (never `NEXT_PUBLIC_`). Unset → fixtures; set → client.
Components must work unchanged in both modes. No React component may import fixtures or DTOs.

## Content (deterministic, never implied live; persistent synthetic-data/status badge)

- `/research` (active opportunities): KPI row (open opportunities, average expected return,
  simulated net P&L, closed demo trades); filters (league/sport, min expected return, status);
  sortable table with event, league/sport, market (type/period/strike), selection, market price
  (implied %), fair probability %, probability edge (pts), expected return (EV %), detected-at
  (ET, mono), status chip, quote freshness from `quote_age_seconds`. Expandable row/detail panel
  with latest observation fields and the observation timeline.
- `/research/history`: historical opportunities with detected time, observation count, final state
  and result where available; expandable observation history.
- `/research/trades`: paper trades table (entry price, stake, quantity, entry expected return,
  status, settlement price, payout, gross/net P&L, return %, opened/closed timestamps) with
  explicit "paper trades, no real money" copy and `is_simulated` marked.
- `/research/performance`: total net P&L, return %, open/closed counts (or won/lost/push/void),
  and a cumulative P&L series chart. Hand-roll an accessible SVG chart (`role="img"`,
  `aria-label`, axis/legend, responsive `viewBox`) plus a table fallback. No chart dependency.
- Every page shows a "data source" panel: fixtures vs python-api, and health data when live. If a
  contract field is unavailable, show "not provided" — never invent a value. Mark fixture
  assumptions with `// CONTRACT-REQUEST:` comments.

## Tests

`tests/research-*.test.ts` (Vitest node env): DTO→view-model mapping, envelope parsing/pagination,
filter/sort helpers, percent and signed-money formatting, cumulative series building, fixture
internal consistency (e.g. net P&L consistent with stake/price/status), and fixture fallback when
`RESEARCH_API_BASE_URL` is unset.

## Rules

No new npm dependencies. Do **not** run `npm run build` (root owns builds). Validate with
`npx tsc --noEmit` and `npx vitest run tests/research-*.test.ts`; other agents' in-flight files may
not compile — yours must. If you need a dev server: `PORT=3102 npx next dev`, kill it afterwards.
Match the existing design language (Paper panels, large radii, overline labels, `h6` titles,
`body2` copy, mono numerals, chips, `alpha()` tints). Tables may scroll horizontally inside their
panel; no page-level overflow. No secrets, no commits.

## Final report

Route + section structure; files created; how fixtures and the live API share one boundary; the
DTO/view-model split; test names + results; the contract requests you identified (root owns
`docs/API_CONTRACT_REQUESTS.md`); anything root must wire at integration.

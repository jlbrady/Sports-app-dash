# Astra review handoff — SillySportsDash frontend

Prepared 2026-09-18 for a one-time cross-repository review.

Frontend repository: `/home/james-brady/projects/silly-sports-dash/Sports-app-dash`
Backend repository: `/home/james-brady/projects/novig-fair-value-research`

Everything below is either **verified** (evidence quoted: command output, file contents, HTTP
responses) or explicitly marked **assumption**. No application code was changed while preparing
this document; this file is the only addition, and it is untracked (not committed).

---

## 1. Snapshot

| Item | Value |
| --- | --- |
| Frontend branch | `main` |
| Frontend HEAD | `c67ed57947c5bcf01326e221c958ea92a749aa6d` — "Use the backend's canonical payloads as research fixtures" |
| Frontend working tree | **clean** before this handoff (0 modified/untracked files); after it, exactly one untracked file: this document |
| Frontend tags | `v0.2.0`, `good-baseline` — both point at `9c7bff8`, i.e. **two commits behind HEAD** (`98a2886` gitignore fix, `c67ed57` canonical fixtures). The tags are *not* a pointer to this snapshot. |
| Backend branch | `deepseek_model` |
| Backend HEAD | `c6ce51d5835d07dca7fce0113987eafbdabbba46` — "Prepare the MVP: API container, entrypoint and convergence plan" |
| Backend working tree | clean |
| Running processes | none (no uvicorn, Next server, or headless Chromium) |

Deployed frontend: `https://sillysportsdash.com` (Vercel). Last verified deploy: commit `c67ed57`,
Vercel status `success`, all five user routes HTTP 200, research section running on fixtures
(no API URL configured in that project).

---

## 2. What the frontend currently implements

### 2.1 Board (`/`)

- Nine tracked teams: Yankees, Michigan Football, Michigan Basketball, Michigan Hockey, Knicks,
  Rangers, Red Sox, Celtics, Bruins (`config/tracked-teams.ts`).
- Per team: state (`live`/`upcoming`/`season-complete`/`source-error`), opponent, home/away, live
  score, kickoff, TV/streaming, per-field source attribution, season context (record, standing,
  ranking, last result), fresh/stale/feed-issue status.
- KPI row, league filter, attention queue, source-ladder explainer, provider-health panel
  (`components/source-health-panel.tsx`, fed by `DashboardPayload.sourceHealth`).
- Server-rendered first paint; client polls `/api/dashboard` every 60s; `?force=1` bypasses the
  60s in-memory cache. Node runtime, `force-dynamic` (`app/page.tsx`, `app/api/dashboard/route.ts`).
- Upstream adapters (`lib/sports/sources/`): MLB Stats API, NHL API, NBA CDN + nba.com, ncaa.com,
  mgoblue.com (DOM selectors), ESPN `site.web.api.espn.com`. Reconciliation in
  `lib/sports/reconcile.ts` (precedence, manual broadcast overrides, season-context propagation,
  stale semantics, provider health).

### 2.2 Research Lab (`/research`, `/research/history`, `/research/trades`, `/research/performance`)

Layering (strict; components never touch DTOs or fixtures):

```text
Python read API  →  lib/research/client.ts  →  lib/research/service.ts
                       (HTTP + envelope)         (fixtures ⇄ API selection)
                                                        ↓
                                            lib/research/adapter.ts (DTO → view model)
                                                        ↓
                                  app/research/** (server components) → components/research/**
```

- Active opportunities: KPI row, league / minimum-EV / status filters, sortable table
  (event, market, selection, market price %, fair probability %, edge pts, expected return %,
  last detected, status), expandable row with observation timeline, synthetic/live provenance panel.
- History: same table in history mode plus a lifecycle explainer.
- Demo trades: status filter, ordering, stake / entry price / entry EV / settlement / net P&L /
  return, "simulated only" notice.
- Performance: KPI row, hand-rolled accessible SVG cumulative P&L chart with table fallback,
  reporting window.
- No charting or data-grid dependency; no quantitative re-derivation anywhere (the adapter formats
  and sorts only).

### 2.3 Site shell

`components/app-header.tsx` + `app/layout.tsx`: sticky header, brand, "Board" / "Research Lab"
navigation with active-route state, skip link to `#main-content`, responsive at 420px.

---

## 3. Exact API expectations

Source of truth for behaviour: `lib/research/client.ts`, `lib/research/service.ts`,
`lib/research/types.ts`. Base URL comes from the server-only `RESEARCH_API_BASE_URL`; requests are
made from the server (never the browser), with `cache: "no-store"`, a 6 s timeout, and no auth
headers.

| # | Request the frontend makes | Called from | Expected response |
| --- | --- | --- | --- |
| 1 | `GET /api/v1/opportunities?status=active&environment=<env>&limit=200` | `service.getActiveOpportunities()` | `{items: OpportunityDto[], total, limit, offset}` |
| 2 | `GET /api/v1/opportunities?status=expired,event_started,settled,invalidated&environment=<env>&limit=200` | `service.getHistoricalOpportunities()` | same envelope |
| 3 | `GET /api/v1/opportunities/{opportunity_id}` (+ optional `observation_limit`, `observation_offset`) | `service.getOpportunityDetail()` — **defined but not called by any UI page** | `OpportunityDto` |
| 4 | `GET /api/v1/trades?environment=<env>&limit=200` | `service.getDemoTrades()` | `{items: DemoTradeDto[], total, limit, offset}` |
| 5 | `GET /api/v1/performance/summary?environment=<env>` | `service.getPerformanceSummary()` | `PerformanceSummaryDto` |
| 6 | `GET /api/v1/performance/series?bucket=day&environment=<env>` | `service.getPerformanceSeries()` | see nullability note below |
| 7 | `GET /api/v1/health` | `service.getHealth()` | `HealthDto` |

**Not called today:** `/api/v1/opportunities/{id}/observations`, `/api/v1/markets/{id}`,
`/api/v1/markets/{id}/observations`.

Envelope validation (`client.ts:parseListEnvelope`): the response must be an object with an `items`
array and numeric `total`, `limit`, `offset`, otherwise a `ResearchApiError` is raised and the
service falls back to fixtures with an error reported in the UI.

### 3.1 Environment settings

| Side | Variable | Frontend behaviour |
| --- | --- | --- |
| Frontend | `RESEARCH_API_BASE_URL` | Server-only. Set → read the API; unset → deterministic fixtures. Never `NEXT_PUBLIC_`. |
| Frontend | `RESEARCH_API_ENVIRONMENT` | Server-only, default `"all"`. Sent as `environment` on requests 1–6. Rationale: the API itself defaults to `live`, which hides seeded/paper rows; the dashboard asks for everything and labels each row's `data_environment` instead. |
| Backend | `DATABASE_URL`, `API_ALLOWED_ORIGINS`, `API_DEFAULT_ENVIRONMENT`, `PORT`, `LOG_LEVEL` | Not set by the frontend. Since all calls are server-side, the frontend does not require CORS; the backend matrix nevertheless sets `API_ALLOWED_ORIGINS` to the deployed frontend origin. |

### 3.2 Nullability the frontend assumes

Verified by reading `lib/research/types.ts` and cross-checking the backend's OpenAPI/schemas.

- **Required** (the UI renders them directly): `OpportunityDto.opportunity_id, selection,
  model_id, model_version, first_detected_at, last_detected_at, status, data_environment`;
  `ObservationDto.observation_id, market_id, selection, observed_at, ingested_at, source,
  market_price, market_implied_probability`; `DemoTradeDto.demo_trade_id, opportunity_id, event_id,
  market_id, selection, strategy_id, strategy_version, status, opened_at, stake, quantity,
  entry_price, is_simulated, data_environment`; `PerformancePointDto.bucket_start,
  realized_net_pnl, incremental_net_pnl, cumulative_realized_net_pnl, trades_closed`;
  `HealthDto.status, schema_version, data_environment`.
- **Nullable / optional and handled**: `OpportunityDto.last_qualifying_at, status_reason,
  best_probability_edge, best_expected_return, best_observed_at, latest_observation`;
  `ObservationDto.fair_price, fair_probability, probability_edge, expected_return,
  fee_per_contract, quote_age_seconds, available_liquidity, book_state, opportunity_id` (census rows);
  `DemoTradeDto.closed_at, entry_fair_probability, entry_probability_edge, entry_expected_return,
  entry_fee_per_contract, settlement_price, payout, gross_pnl, net_pnl, return_fraction`.
- **Deliberate platform widening**: `DataEnvironment` is `live | synthetic | mixed | none`
  (the backend computes `none`/`mixed` for its health endpoint).
- **Open mismatch (see §6.1)**: `PerformanceSummaryDto.since` and `.until` are declared
  `string` (non-null) in the frontend, while the backend schema declares `str | None`.
- **Assumption**: `event_id` and `market_id` are absent on opportunity rows (the ids live on the
  nested `event`/`market` summaries). The frontend made them optional after the backend's
  conformance tool classified them `CLIENT-DERIVED`; verified against
  `api/examples/opportunities.json` (neither key is present).
- **Assumption accepted from the backend's example**: `/performance/series` returns a **bare JSON
  array** of points. `client.ts` accepts a bare array or `{items: [...]}` to be tolerant.

---

## 4. Fixtures: provenance and parity

`lib/research/fixtures/*.json` are **byte-identical copies** of the backend's generated examples in
`novig-fair-value-research/api/examples/` (verified by md5 on 2026-09-18):

| Backend example | Frontend fixture | md5 (8 chars) | Result |
| --- | --- | --- | --- |
| `health.json` | `lib/research/fixtures/health.json` | `a9d4b556` | MATCH |
| `opportunities.json` | `lib/research/fixtures/opportunities.json` | `68b7ffea` | MATCH |
| `trades.json` | `lib/research/fixtures/trades.json` | `9c6ee4b9` | MATCH |
| `performance_summary.json` | `lib/research/fixtures/performance-summary.json` | `db410e4f` | MATCH |
| `performance_series.json` | `lib/research/fixtures/performance-series.json` | `1d32b640` | MATCH |
| `opportunity_detail.json` | `lib/research/fixtures/opportunity-detail.json` | `5445217d` | MATCH |

`lib/research/fixtures.ts` imports those JSON files and re-exports the envelope/items used by the
service. Consequence: the fixture-driven production site renders exactly what the API would
return over the same seed (values like "Demo Home 6", `data_environment: "synthetic"`), so it
cannot drift in *shape*.

**Assumption / residual risk:** the copies are static. The frontend has **no automated parity
check** against the backend examples; refreshing them is a manual `cp` (documented in
`fixtures.ts`). A backend contract change would not fail any frontend test today.

---

## 5. Verification already performed

### 5.1 Frontend gates (at `c67ed57`)

| Command | Result |
| --- | --- |
| `npx tsc --noEmit` | clean (exit 0) |
| `npx vitest run` | **63 passed, 3 skipped** (66 total; the 3 skips are the network-gated `tests/espn-live.integration.test.ts`) |
| `npm run build` | success; routes `/`, `/api/dashboard`, `/research`, `/research/history`, `/research/trades`, `/research/performance` |

Test suites: `research-adapter`, `research-fixtures`, `research-service` (stub HTTP server proving
the fixtures ⇄ API switch), `espn-mapping`, `mgoblue-dom`, `mgoblue-football`, `reconcile`,
`reconcile-coverage`, `fetch-utils`, `ui-team-card`, `ui-dashboard-shell`, `source-helpers`.

### 5.2 Live-API integration, verified locally against the real backend

```bash
# backend
cd /home/james-brady/projects/novig-fair-value-research
.venv/bin/python scripts/seed_demo_data.py --reset
.venv/bin/python -m uvicorn nfr.api.app:app --host 127.0.0.1 --port 8123

# frontend
cd /home/james-brady/projects/silly-sports-dash/Sports-app-dash
RESEARCH_API_BASE_URL=http://127.0.0.1:8123 npm run build && npm run start
```

Verified observations:

- `GET /api/v1/health` → `status: ok`, `data_environment: synthetic`,
  `schema_version 2026-09-18-v1`, 5 opportunities / 9 observations / 5 trades.
- `GET /api/v1/opportunities` with **no** `environment` → `total: 0` (the API defaults to `live`);
  with `environment=synthetic` or `all` → `total: 5`. This is why the frontend sends `all`.
- `/research`, `/research/history`, `/research/trades`, `/research/performance` all rendered real
  API rows (Python API badge, host `127.0.0.1:8123`, backend health/schema, ingest timestamps).
- Browser interaction pass over CDP (`scripts/verify-ui.mjs interactions`): expand observation row,
  status filter, minimum-EV filter, trade-status filter, and tab navigation **all succeeded**, with
  **zero console errors and zero failed requests**, no horizontal overflow at 1440 px or 420 px.
- One real bug was found and fixed by this integration: the default "Any expected return" filter
  was hiding the backend's legitimately cost-negative rows (raw edge positive, EV negative after
  fees). The default is now an explicit no-threshold and the table explains the semantics.

### 5.3 Deployment

- Pushes to `main` deploy through Vercel: the last two deploys (`e9e3530`, `c67ed57`) reported
  `Deployment has completed` via the GitHub commit status, and `c67ed57` is what production serves.
- Production currently runs **fixtures** (no `RESEARCH_API_BASE_URL` in that project). Its
  research pages render the canonical fake payloads with the "Synthetic fixtures" badge.

### 5.4 Not verified (do not assume)

- The deployed pair (frontend on Vercel ⇄ hosted API): **impossible today**, no hosted API exists.
- Non-synthetic ("live") production data.
- Tablet mid-widths, Safari/Firefox, or assistive-technology behaviour (only Chromium at 1440/1024/
  420 has been used).
- The backend's own gates (292 tests, lint, `research/contract_conformance.py`) — those are the
  backend's claims; the frontend did not re-run them during this handoff.

---

## 6. Known issues, disagreements, blockers

### 6.1 `since`/`until` nullability — **open disagreement, small**

The backend's `PerformanceSummaryDTO` declares `since: str | None` and `until: str | None`
(verified in `src/nfr/api/schemas.py`), and their `docs/MVP_CONVERGENCE.md` lists this as an open
decision. The frontend's `PerformanceSummaryDto` declares both as required `string`
(`lib/research/types.ts`). Runtime behaviour is safe — `formatEtDateLong(null)` renders "—" — so
this is a type-level lie rather than a crash. Recommended resolution: frontend types become
`string | null` (the backend keeps emitting null on an empty ledger).

### 6.2 Observation timelines are fixture-only in live mode — **functional gap**

The expandable observation timeline reads `OpportunityDto.observations`, which exists in the
canonical fixtures but **not** in live list responses: the backend's conformance tool classifies
`observations` as `DEFER` ("history stays on `GET /opportunities/{id}/observations`"). Today the UI
renders an explanatory message when the array is absent, so it degrades honestly, but a live user
gets no timeline. Fixing it means either calling the observations endpoint (the client already has
the plumbing for `/opportunities/{id}`) or asking the backend for an `expand=` on list rows.

### 6.3 Deployment blockers (both need the repository owner)

- **M-1:** no hosted API. The backend now ships a `Dockerfile` + `scripts/docker_entrypoint.sh`, so
  hosting is a deployment decision/credential, not missing code.
- **M-2:** no `RESEARCH_API_BASE_URL` in the Vercel project (and no Vercel credentials in this
  environment), so production cannot reach an API even if one existed.
- Adjacent decisions: MVP data policy (synthetic seed vs backfilled real rows vs scheduled
  ingestion), public-API auth/rate-limiting, and the exact `API_ALLOWED_ORIGINS` list.

### 6.4 Other known issues (frontend backlog, none blocking review)

- `docs/IMPROVEMENT_BACKLOG.md` B-1: the NCAA source (`lib/sports/sources/ncaa.ts`) parses 0
  records — reported as `degraded` in provider health; Michigan basketball/hockey are covered by
  ESPN + MGoBlue.
- B-4: `/favicon.ico` 404 and hot-linked team logos with no fallback (`cdn.nba.com` is blocked from
  some networks, including this one).
- B-5: no ESLint/CI in the frontend repo; the gates are `tsc`, Vitest and the build.
- B-10: `origin/codex-customizable-dashboard-preview` holds an unmerged board-preferences feature
  that touches `DashboardShell`.
- Both repositories now contain a `docs/MVP_CONVERGENCE.md`; the backend's is authoritative for its
  side, the frontend's for the UI side. They currently agree on the blockers.

---

## 7. Questions Astra should resolve

1. **Hosting**: which target for the API (container host, existing hardware, or a temporary
   tunnel), and is spend authorised? The backend image and entrypoint are ready.
2. **MVP data policy**: synthetic seed only, backfilled real census rows, or scheduled ingestion?
   Each has different freshness and provider-quota implications.
3. **Public API posture**: unauthenticated read-only as today, or an API key / rate limit before
   the URL is public?
4. **`since`/`until`**: confirm the frontend should tolerate null (preferred) rather than asking the
   backend to synthesise a window.
5. **Observation timeline**: for MVP, should the frontend call
   `GET /opportunities/{id}/observations` (one extra request per expanded row) or should the
   backend add an `expand=` parameter to embed a page of observations?
6. **Fixture parity automation**: should the frontend add a test that compares its fixture checksums
   with the backend's `api/examples/*.json`, and/or run the backend's
   `research/contract_conformance.py` in its own validation chain?
7. **CORS origins**: exact list (apex vs www, preview deployments) for `API_ALLOWED_ORIGINS`, and is
   it acceptable that the frontend does not actually need CORS (server-side calls only)?
8. **Section visible before hosting**: keep `/research` in the header showing fixtures, or label it
   more explicitly as a demo until an API is connected?
9. **Tagging**: `v0.2.0` / `good-baseline` sit two commits behind HEAD; should a new tag mark this
   reviewed snapshot instead of moving the existing ones?
10. **Census view**: is a market-scoped observation view (`GET /markets/{id}/observations`, already
    exposed by the API) in MVP scope, or explicitly deferred?

---

## 8. Where to look first

| Question | File |
| --- | --- |
| What does the frontend send? | `lib/research/client.ts`, `lib/research/service.ts` |
| What shapes/nullability does it assume? | `lib/research/types.ts` |
| How are values formatted for display? | `lib/research/adapter.ts` |
| What does the UI look like? | `components/research/*`, `app/research/**` |
| Fixtures and their provenance | `lib/research/fixtures.ts`, `lib/research/fixtures/*.json` |
| Integration state and blockers | `docs/INTEGRATION_STATUS.md`, `docs/MVP_CONVERGENCE.md` |
| Contract requests and their answers | `docs/API_CONTRACT_REQUESTS.md`, `docs/EV_API_INTEGRATION.md` |
| Backend contract of record | `../novig-fair-value-research/docs/API_CONTRACT.md`, `api/openapi.json`, `api/examples/*` |

This snapshot is frozen for review: no further edits are being made while Astra runs.

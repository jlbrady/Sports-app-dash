# Research section ↔ Python backend integration status

Frontend-owned view of the cross-repository convergence. The backend's own status file lives at
`novig-fair-value-research/docs/INTEGRATION_STATUS.md` and remains authoritative for its side.

| Field | Value |
| --- | --- |
| Research route | `/research` (sections: `/research`, `/research/history`, `/research/trades`, `/research/performance`) |
| Dashboard sections complete | Active opportunities, History, Demo trades and Performance are all implemented and render on fixtures or the v1 API |
| Current data source | **Fixtures by default** (deterministic, synthetic, clearly labelled); the same pages were verified against the local seeded v1 API on 2026-09-18 |
| Backend contract version known | **v1** — `novig-fair-value-research/docs/PERSISTENCE_AND_API_SPEC.md` (frozen tables/units/enums) |
| Backend HTTP surface | **Implemented v1** — GET paths under `/api/v1` plus, since v1.0.0, the live endpoints (`GET /live/status`, `GET /live/orders`, `POST /live/control`, the only write); `api/openapi.json` and the generated examples are pinned by the backend's contract tests |
| Live trading | **v1.0.0** — `/live` page and header Paper \| Live switch (`lib/live/*`, `app/api/live/*`); see the backend's `docs/LIVE_TRADING.md` |
| API adapter status | Contract-aligned `client.ts` + `adapter.ts` + `service.ts`; the observation timeline is loaded through the server-side proxy route `app/api/research/opportunities/[opportunity_id]/observations`. The fixtures↔API switch is covered by `tests/research-service.test.ts`; an empty result is worded from the proxy's `source`, so fixture-payload gaps are never reported as "no observations exist" |
| Known backend gaps | None for the v1 read contract. Deployment remains blocked on an API host and server-side frontend environment variables |
| Pending contract requests | None — `docs/API_CONTRACT_REQUESTS.md` R-1 … R-8 were answered by the backend on 2026-09-18 |
| Fixture-only assumptions | None for the v1 fields. The frontend still falls back to the generated synthetic examples when `RESEARCH_API_BASE_URL` is unset or a local call fails, and labels that state in the data-source panel |
| Fixture provenance | **Canonical and now enforced** — `lib/research/fixtures/*.json` are byte-identical copies of the backend's generated `api/examples/*.json` (pinned by their `tests/test_contract_artifacts.py`), including the synthetic multi-observation timeline example. `tests/research-fixture-parity.test.ts` fails on drift whenever the sibling checkout is present, and skips when it is not. Refresh by copying the examples again. |
| MVP convergence | See `docs/MVP_CONVERGENCE.md` — remaining blockers are M-1 (host the API) and M-2 (Vercel env vars), both requiring owner credentials/decisions. |
| Current integration milestone | **6/6 (local)** — contract recorded (1), DTOs/adapter aligned to the real field names (2), fixtures API-shaped (3), components view-model only (4), frontend consumes the running local Python API (5), browser-verified against it (6). Production still runs fixtures because no API is deployed yet. |
| Last successful dashboard smoke test | 2026-09-18, **live local Python API** and reproducible with `scripts/verify-integration.sh --browser`: the deterministic synthetic store is seeded into a throwaway database under `/tmp`, `uvicorn nfr.api.app:create_app` serves it on `127.0.0.1:8137`, and this app runs against it via `RESEARCH_API_BASE_URL`. Health reported `status=ok`, `data_environment=synthetic`, schema `2026-09-18-v1`; `/`, `/api/dashboard` and all four research routes returned HTTP 200; `/research` rendered the "Python API" badge; the proxy returned the three-row synthetic timeline for `opp_b05d0947…`. Chromium verification passed expand-row, filters and tab navigation with zero console messages, zero failed requests and no horizontal overflow at 1440px. In fixtures mode the same tree serves the canonical payloads, labels them "Synthetic fixtures", and words an empty timeline as a fixture-payload gap rather than as missing history. |

## Section status

| Section | State | Notes |
| --- | --- | --- |
| Site header/navigation | done | `components/app-header.tsx` + `app/layout.tsx` (Board + Research Lab) |
| `/research` active opportunities | done | KPI row, league/EV/status filters, sortable table, expandable observation timeline, synthetic/live provenance |
| `/research/history` | done | Historical list, lifecycle explainer, observation timelines |
| `/research/observations` | done | Observation census with decision/research-state filters, including unattached rows |
| `/research/trades` | done | Paper trades, settlement, P&L and return columns, simulated-only notice |
| `/research/performance` | done | Summary KPIs, cumulative P&L SVG chart with table fallback, reporting window |
| API client / adapter / service | done | DTO → client → adapter → view model → components; components never import fixtures or DTOs |
| Live API wiring | **done (local)** | Verified against the real seeded API on 127.0.0.1:8137, including server-side observation history; production needs `RESEARCH_API_BASE_URL` set in Vercel when the API is hosted |

## Convergence checklist (frontend side)

1. Contract understood and recorded — **done** (this file + `docs/EV_API_INTEGRATION.md` +
   `docs/API_CONTRACT_REQUESTS.md`).
2. Frontend DTOs match contract field names and units — **done** (`lib/research/types.ts`).
3. Fixtures are API-shaped (same envelope/fields the live API will return) — **done**
   (`lib/research/fixtures.ts`, guarded by `tests/research-fixtures.test.ts`).
4. Components consume view models only (no fixture/DTO imports in React) — **done**.
5. Point the adapter at a live local API — **done** (`RESEARCH_API_BASE_URL=http://127.0.0.1:8137`
   against their seeded uvicorn app).
6. Browser verification against the live API — **done** (see the smoke-test row above).

## Frontend completion evidence (2026-09-18)

### Live-API findings that changed the frontend

- The API's list endpoints default to `environment=live`; seeded/paper rows are invisible unless
  `environment=all|synthetic` is passed. The service now sends
  `RESEARCH_API_ENVIRONMENT` (default `live`) so official paper-demo aggregates exclude synthetic
  baseline rows; the UI labels each row's environment when the operator explicitly requests all.
- Contract names replaced the provisional fixture names: `status` (+ `status_reason`),
  `selection_label`, `best_expected_return` / `best_probability_edge` / `best_observed_at`,
  `realized_net_pnl` / `total_staked` / `realized_return_fraction`, `wins/losses/pushes/voids`,
  and series points with `incremental_net_pnl` / `cumulative_realized_net_pnl` / `bucket_end`.
- The default "Any expected return" filter was silently hiding cost-negative rows (the backend
  returns real rows whose raw edge is positive but whose expected return is negative after fees).
  The default is now an explicit no-threshold, with the semantics explained in the table header.
- Period tokens are backend enums (`FULL_GAME`); the adapter renders readable copy and omits the
  full-game default.
- Observation history is no longer fixture-only: expanded rows call the frontend's server-side
  proxy, which reads `GET /api/v1/opportunities/{id}/observations` and returns view models to the
  browser. The proxy keeps the Python API and credentials on the server.
- The active page separates backend raw-edge activity from profitability: it reports the number of
  positive net-EV rows and explains the cost-negative state instead of presenting every active
  raw-edge row as a qualifying edge.

- `npx tsc --noEmit` clean; `npm test` → 88 passed / 3 skipped (network-gated); `npm run build`
  emits the six user/API routes plus the server-side observation proxy.
- `scripts/verify-integration.sh [--browser]` runs the whole local pair (synthetic seed → uvicorn →
  build → `next start`) and asserts health, the seeded opportunity, the proxy, monitoring, the
  no-positive-net-EV state and every research route; `--browser` covers desktop interactions and a
  420px mobile layout. It exits non-zero on any failure and cleans up its own process groups and
  database.
- `tests/research-adapter.test.ts` — contract units → display formatting, view-model mapping,
  filtering/sorting.
- `tests/research-fixtures.test.ts` — fixtures satisfy the contract's trade maths, performance
  aggregates and cumulative series.
- `tests/research-service.test.ts` — fixtures when the env var is unset, `python-api` when set
  against a stub implementing the v1 endpoints, observation-history loading, and honest fixture
  fallback with an error when the API is unreachable.

## End-state acceptance criterion

```text
deterministic Python seed data
        ↓
Python read API
        ↓
OpenAPI-defined DTOs
        ↓
SillySportsDash adapter
        ↓
research dashboard
        ↓
browser verification
```

A successful frontend build alone does not prove integration; the acceptance test is the
dashboard rendering from the real local Python API with `RESEARCH_API_BASE_URL` set.

## How to switch from fixtures to the live API

1. Start the backend API locally (their `src/nfr/api`).
2. Set the server-only env var `RESEARCH_API_BASE_URL` (e.g. `http://127.0.0.1:8000`) — never
   `NEXT_PUBLIC_*`, and never commit a value.
3. Reload `/research`; the service switches from fixtures to the API and the synthetic-data badge
   reports the live environment instead.
4. Record the result in this file (milestone + smoke test date).

## Standing rules

- Backend owns `fair_probability`, `market_implied_probability`, `probability_edge`,
  `expected_return`, opportunity lifecycle, demo-trade settlement and P&L maths.
- Frontend owns navigation, layout, information hierarchy, tables, charts, filtering, formatting,
  UI state, adapters and view models.
- Probabilities are decimals in `[0,1]`; `expected_return` is net per $1 payout; timestamps are UTC
  ISO-8601 (`Z`) rendered in ET. The frontend never re-derives P&L.

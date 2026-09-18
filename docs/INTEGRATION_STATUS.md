# Research section ↔ Python backend integration status

Frontend-owned view of the cross-repository convergence. The backend's own status file lives at
`novig-fair-value-research/docs/INTEGRATION_STATUS.md` and remains authoritative for its side.

| Field | Value |
| --- | --- |
| Research route | `/research` (sections: `/research`, `/research/history`, `/research/trades`, `/research/performance`) |
| Dashboard sections complete | Active opportunities, History, Demo trades and Performance are all implemented and render on fixtures |
| Current data source | **Fixtures** (deterministic, synthetic, clearly labelled in the UI) |
| Backend contract version known | **v1** — `novig-fair-value-research/docs/PERSISTENCE_AND_API_SPEC.md` (frozen tables/units/enums) |
| Backend HTTP surface | **Not implemented yet** — backend reports `src/nfr/api` in progress; OpenAPI will be exported to their `api/openapi.json`; no local API responds on ports 8000/8080/5000 |
| API adapter status | Contract-aligned `client.ts` + `adapter.ts` + `service.ts` built; fixture-backed until a base URL is set; the fixtures↔API switch is proven by `tests/research-service.test.ts` against a stub HTTP server implementing the v1 endpoints |
| Known backend gaps | No running API, no `api/openapi.json`, no `docs/API_CONTRACT.md`, no deterministic seed script yet (their checklist items 2–4) |
| Pending contract requests | `docs/API_CONTRACT_REQUESTS.md` (R-1 … R-8) — none received/answered yet |
| Fixture-only assumptions | Event/market summaries embedded on rows (R-1), latest observation embedded on active rows (R-2), peak-edge field (R-3), lifecycle reason text (R-4), health payload shape (R-5), summary counts shape (R-6), selection display token (R-7). Each is marked in the UI/fixtures as a contract request rather than backend truth. |
| Fixture provenance | **Canonical** — `lib/research/fixtures/*.json` are copies of the backend's generated `api/examples/*.json` (pinned by their `tests/test_contract_artifacts.py`), so fixture mode cannot drift from the contract. Refresh by copying the examples again. |
| MVP convergence | See `docs/MVP_CONVERGENCE.md` — remaining blockers are M-1 (host the API) and M-2 (Vercel env vars), both requiring owner credentials/decisions. |
| Current integration milestone | **6/6 (local)** — contract recorded (1), DTOs/adapter aligned to the real field names (2), fixtures API-shaped (3), components view-model only (4), frontend consumes the running local Python API (5), browser-verified against it (6). Production still runs fixtures because no API is deployed yet. |
| Last successful dashboard smoke test | 2026-09-18, **live Python API**: seeded their store (`.venv/bin/python scripts/seed_demo_data.py --reset`), ran `uvicorn nfr.api.app:app` on 127.0.0.1:8123, started this app with `RESEARCH_API_BASE_URL=http://127.0.0.1:8123`, then drove Chromium over CDP. `/research` + `/research/history` + `/research/trades` + `/research/performance` all HTTP 200 with real API rows (Python API badge, host, `Synthetic seed data` from health); expand-row, status filter, min-EV filter, trade-status filter and tab navigation all succeeded; zero console errors, zero failed requests, no horizontal overflow at 1440px or 420px. |

## Section status

| Section | State | Notes |
| --- | --- | --- |
| Site header/navigation | done | `components/app-header.tsx` + `app/layout.tsx` (Board + Research Lab) |
| `/research` active opportunities | done (fixtures) | KPI row, league/EV/status filters, sortable table, expandable observation timeline, synthetic-data badge |
| `/research/history` | done (fixtures) | Historical list, lifecycle explainer, observation timelines |
| `/research/trades` | done (fixtures) | Paper trades, settlement, P&L and return columns, simulated-only notice |
| `/research/performance` | done (fixtures) | Summary KPIs, cumulative P&L SVG chart with table fallback, reporting window |
| API client / adapter / service | done | DTO → client → adapter → view model → components; components never import fixtures or DTOs |
| Live API wiring | **done (local)** | Verified against the real seeded API on 127.0.0.1:8123; production needs `RESEARCH_API_BASE_URL` set in Vercel when the API is hosted |

## Convergence checklist (frontend side)

1. Contract understood and recorded — **done** (this file + `docs/EV_API_INTEGRATION.md` +
   `docs/API_CONTRACT_REQUESTS.md`).
2. Frontend DTOs match contract field names and units — **done** (`lib/research/types.ts`).
3. Fixtures are API-shaped (same envelope/fields the live API will return) — **done**
   (`lib/research/fixtures.ts`, guarded by `tests/research-fixtures.test.ts`).
4. Components consume view models only (no fixture/DTO imports in React) — **done**.
5. Point the adapter at a live local API — **done** (`RESEARCH_API_BASE_URL=http://127.0.0.1:8123`
   against their seeded uvicorn app).
6. Browser verification against the live API — **done** (see the smoke-test row above).

## Frontend completion evidence (2026-09-18)

### Live-API findings that changed the frontend

- The API's list endpoints default to `environment=live`; seeded/paper rows are invisible unless
  `environment=all|synthetic` is passed. The service now sends
  `RESEARCH_API_ENVIRONMENT` (default `all`) and the UI labels each row's environment.
- Contract names replaced the provisional fixture names: `status` (+ `status_reason`),
  `selection_label`, `best_expected_return` / `best_probability_edge` / `best_observed_at`,
  `realized_net_pnl` / `total_staked` / `realized_return_fraction`, `wins/losses/pushes/voids`,
  and series points with `incremental_net_pnl` / `cumulative_realized_net_pnl` / `bucket_end`.
- The default "Any expected return" filter was silently hiding cost-negative rows (the backend
  returns real rows whose raw edge is positive but whose expected return is negative after fees).
  The default is now an explicit no-threshold, with the semantics explained in the table header.
- Period tokens are backend enums (`FULL_GAME`); the adapter renders readable copy and omits the
  full-game default.

- `npx tsc --noEmit` clean; `npm test` → 61 passed / 3 skipped (network-gated); `npm run build`
  emits all six routes.
- `tests/research-adapter.test.ts` — contract units → display formatting, view-model mapping,
  filtering/sorting.
- `tests/research-fixtures.test.ts` — fixtures satisfy the contract's trade maths, performance
  aggregates and cumulative series.
- `tests/research-service.test.ts` — fixtures when the env var is unset, `python-api` when set
  against a stub implementing the v1 endpoints, and honest fixture fallback with an error when the
  API is unreachable.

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

1. Start the backend API locally (their `src/nfr/api`, once it exists).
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

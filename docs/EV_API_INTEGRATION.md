# EV / research API integration reference

What the SillySportsDash research section needs from the Python sports-market backend, and how the
frontend consumes it.

**Contract of record**: `novig-fair-value-research/docs/PERSISTENCE_AND_API_SPEC.md` (v1) plus the
FastAPI surface under construction (`src/nfr/api`, OpenAPI to be exported to `api/openapi.json`,
human contract in their `docs/API_CONTRACT.md`). The backend owns quantitative semantics; this
document records what the UI reads, not what the backend must become.

Frontend-owned companion docs: `docs/API_CONTRACT_REQUESTS.md` (requests back to the backend) and
`docs/INTEGRATION_STATUS.md` (convergence status).

---

## Where the section lives

| Route | Purpose |
| --- | --- |
| `/research` | Active +EV opportunities with KPI row, filters, sortable table and observation detail |
| `/research/history` | Historical opportunities, their lifecycle state and observation timelines |
| `/research/trades` | Demo/paper trades with settlement and simulated P&L |
| `/research/performance` | Simulated performance summary and cumulative P&L series |

Navigation is provided by `components/app-header.tsx` ("Research Lab").

## Architecture (do not bypass these layers)

```text
Python read API (contract v1)
        ↓
lib/research/client.ts      server-side HTTP client (envelope parsing, timeouts, query building)
        ↓
lib/research/adapter.ts     pure DTO → view-model mapping (percentages, ET, labels, sort/filter)
        ↓
lib/research/service.ts     fixtures ⇄ live API selection (single entry point for pages)
        ↓
app/research/**             async server components
        ↓
components/research/**      client components (tables, filters, KPIs, chart)
```

- `lib/research/types.ts` holds both `*Dto` (contract-shaped) and `*View` (UI-shaped) types.
- Components import **only** view models; they never touch fixtures or DTOs.
- The Python API is never called from the browser. `RESEARCH_API_BASE_URL` is server-only and must
  not be prefixed `NEXT_PUBLIC_`.
- With the env var unset the section runs on deterministic fixtures (`lib/research/fixtures.ts`).
  With it set, the same pages read the API. If the API is configured but unreachable, the section
  falls back to fixtures **and** shows the failure in the data-source panel.

## Endpoints the frontend uses

| Frontend call | Endpoint | Notes |
| --- | --- | --- |
| Active opportunities | `GET /api/v1/opportunities?status=active&limit=200` | Returns the list envelope |
| Historical opportunities | `GET /api/v1/opportunities?status=expired,event_started,settled,invalidated` | Same envelope |
| Opportunity detail | `GET /api/v1/opportunities/{id}?observation_limit=&observation_offset=` | Detail + observations |
| Observations | `GET /api/v1/opportunities/{id}/observations` | Timeline, loaded by the frontend's server-side proxy when a row expands |
| Observation census | `GET /api/v1/observations` | All stored rows, including rejected and unattached census observations |
| Demo trades | `GET /api/v1/trades?limit=200` | Envelope |
| Performance summary | `GET /api/v1/performance/summary` | Aggregates |
| Performance series | `GET /api/v1/performance/series?bucket=day` | Array of points (bare array or `{items}` accepted) |
| Health | `GET /api/v1/health` | Shown in the data-source panel |
| Monitoring | `GET /api/v1/monitoring` | Runner health, persistent budget and prospective paper-record summary |

List responses are `{ "items": [...], "total": n, "limit": l, "offset": o }` (default limit 50,
max 200). `applyListEnvelope` in `client.ts` rejects any response missing those fields rather than
silently rendering partial data.

## Semantics the frontend relies on

- **Probabilities are decimals in [0,1].** `probability_edge: 0.034` is 3.4 percentage points.
  The adapter multiplies by 100 for display only; it never rescales data it sends back.
- **`expected_return` is the EV the UI labels "EV"** — expected net profit per $1 of payout after
  fees, rounding and allowances. The frontend does not recompute it.
- **`market_price` is a dollar contract price in (0,1)** and equals `market_implied_probability`
  for Kalshi binaries.
- **Money is backend-computed.** `gross_pnl`, `net_pnl`, `payout` and `return_fraction` are rendered
  as received. The frontend has no P&L formula anywhere (verified by `tests/research-fixtures.test.ts`,
  which checks that the fixtures themselves satisfy the contract formulas rather than re-deriving
  them in UI code).
- **Timestamps are UTC ISO-8601 with `Z`.** They are rendered in `America/New_York` with an explicit
  `ET` suffix.
- **Opportunity status enum** `active | expired | event_started | settled | invalidated` maps to
  neutral UI copy; the backend-authored `status_reason` is rendered beside it and is never
  invented by the frontend.
- **Census observations** (`opportunity_id = null`) are not part of an opportunity's timeline; the
  market-scoped view is a future request (R-8).

## What the UI needs that the contract does not yet pin down

Tracked in `docs/API_CONTRACT_REQUESTS.md`:

| Ref | Need | Fallback used today |
| --- | --- | --- |
| R-1 | Embedded event + market summary on opportunity/trade rows | Fixture rows embed them; live mode would need N+1 reads |
| R-2 | Latest observation attached to active opportunities | Fixtures embed `latest_observation` |
| R-3 | Peak edge over an opportunity's lifetime | Frontend derives the max from observation history for a single opportunity |
| R-4 | Human-readable lifecycle reason | Enum mapped to neutral copy |
| R-5 | Health fields: schema version, environment, last ingest per source | Fixture health object |
| R-6 | Performance summary completeness (counts, window, return) | Fixture summary |
| R-7 | Whether `selection` is display-ready for non-binary markets | Adapter formats `YES/NO/OVER` heuristically |
| R-8 | Guarantee that opportunity-scoped observations exclude census rows | Backend guarantee accepted; the UI loads the endpoint instead of assuming an embedded history |

None of these are silently invented: each is either supplied by the contract or derived by the
adapter, and the data-source panel states when the section is on fixtures.

## How to connect the real backend

```bash
# 1. in the backend repo: seed + serve
cd ../../novig-fair-value-research
.venv/bin/python scripts/seed_demo_data.py --reset
.venv/bin/python -m uvicorn nfr.api.app:app --host 127.0.0.1 --port 8123

# 2. in this repo: point the dashboard at it
RESEARCH_API_BASE_URL=http://127.0.0.1:8123 npm run dev
```

`scripts/verify-integration.sh` runs this whole pair non-interactively against a throwaway
synthetic database, and fails if any research route stops serving the labelled synthetic rows.

`RESEARCH_API_ENVIRONMENT` (optional, default `all`) selects which rows the API returns:
`live`, `synthetic` or `all`. The API's own default is `live`, which hides seeded/paper rows — the
dashboard deliberately asks for everything and labels each row's environment instead.

1. Open `/research`. The data-source panel switches from "Synthetic fixtures" to "Python API" and
   shows the host, health status, schema version and last-ingest timestamps.
2. If a call fails, the panel reports the failing call and continues on fixtures — record the
   result in `docs/INTEGRATION_STATUS.md`.
3. For production, set both variables in the Vercel project (server-side, never `NEXT_PUBLIC_`).

The seam is covered by `tests/research-service.test.ts`, which starts a local HTTP server that
implements the endpoints above and asserts that the same service getters return `source:
"python-api"` with no component changes.

## Verified integration (2026-09-18)

Against their seeded API on `127.0.0.1:8137`: opportunities/trades/performance all render real
rows; expanded opportunities load synthetic observation timelines through the frontend proxy; the
browser probe exercised expand-row, filters and tab navigation with zero research console errors
and zero failed requests. Canonical field names in use: opportunity `status`, `status_reason`,
`selection_label`, `observation_count`, `trade_count`, `best_expected_return`,
`best_probability_edge`, `best_observed_at`, `latest_observation`, `event`, `market`; trade
`stake`, `quantity`, `entry_*`, `settlement_price`, `payout`, `gross_pnl`, `net_pnl`,
`return_fraction`; summary `realized_net_pnl`, `total_staked`, `realized_return_fraction`,
`wins/losses/pushes/voids`, `closed_trades`, `since`, `until`; series `bucket_start`, `bucket_end`,
`incremental_net_pnl`, `cumulative_realized_net_pnl`, `trades_closed`.

## Explicit non-goals

- No quantitative logic in JavaScript (fair probability, edge, EV, classification, trade maths).
- No fake production endpoints, no seeded database in this repo, no wagering or venue APIs.
- No direct browser → Python calls (CORS, credentials and caching all stay server-side).

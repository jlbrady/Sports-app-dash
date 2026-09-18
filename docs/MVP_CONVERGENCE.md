# Initial MVP — convergence checklist

The frontend and the Python research backend are contract-aligned and verified together **locally**.
This document is the short list of what remains before the deployed site can run the research
section on the real API, plus the acceptance tests that prove it.

Owner key: **FE** = SillySportsDash (this repo), **BE** = `novig-fair-value-research`, **USER** =
decision or credential only the owner can supply.

---

## 1. Where the MVP stands

| Piece | Status | Evidence |
| --- | --- | --- |
| Board (`/`) — nine teams, header/nav, Michigan football, provider health | **MVP-ready** | Live at sillysportsdash.com (Vercel success); current tree: tsc clean, 84 tests, build green |
| Research UI (`/research` + history/trades/performance) | **MVP-ready** | Live; renders the backend's canonical payloads in fixture mode |
| Contract alignment (names, units, enums) | **done** | DTOs renamed to `status`, `selection_label`, `best_*`, `realized_net_pnl`, `incremental_net_pnl`, … ; backend conformance gate reports 0 drift |
| Fixtures ↔ API parity | **done** | `lib/research/fixtures/*.json` are the backend's generated `api/examples/*.json`, and `tests/research-fixture-parity.test.ts` fails when they drift (it skips when the sibling checkout is absent) |
| Local end-to-end (feeds the real API) | **verified** | `scripts/verify-integration.sh --browser`: synthetic seed + uvicorn on 127.0.0.1:8137, all four research routes + board + `/api/dashboard` HTTP 200, proxy returns the three-row synthetic timeline, browser probe reports zero console messages and zero failed requests |
| API reachable from production | **not done — blocker** | The API only runs locally today |
| Frontend production env vars | **not done — blocker** | Needs `RESEARCH_API_BASE_URL` (+ optional `RESEARCH_API_ENVIRONMENT`) in Vercel |

## 2. What the MVP still needs

| # | Item | Owner | Notes |
| --- | --- | --- | --- |
| M-1 | Run the API somewhere reachable from Vercel | BE + USER | Any container host (Fly/Railway/Render/VPS) or a tunnel for a demo. Needs an account/credentials; no purchase without the owner's say-so. |
| M-2 | Set Vercel project env vars | USER (or a Vercel token for FE) | `RESEARCH_API_BASE_URL=https://<host>` and `RESEARCH_API_ENVIRONMENT=synthetic` for the seeded demo (or `live`/`all`). Server-side only, never `NEXT_PUBLIC_`. |
| M-3 | Seed the hosted store | BE | `scripts/seed_demo_data.py --reset` against the hosted `DATABASE_URL`, or import live rows with `scripts/import_existing_results.py`. |
| M-4 | Confirm CORS/auth posture for a public API | BE + USER | The frontend calls the API server-side, so CORS is not required for it; decide whether the public API should be authenticated or rate-limited. |
| M-5 | Re-run the browser verification against the hosted API | FE | `RESEARCH_API_BASE_URL=https://<host> npm run build && npm run start`, then the CDP probe (`scripts/verify-ui.mjs`). |
| M-6 | Record the result | both | Update `docs/INTEGRATION_STATUS.md` here and the backend's copy. |

Nothing else is blocking: no schema change, no new UI work, and no quantitative logic is missing on
the frontend side.

## 3. Acceptance tests for "MVP converged"

Run these in order; all must pass.

1. **Contract parity** — in the backend repo:
   `.venv/bin/python research/contract_conformance.py` → 0 drift, 0 stale exceptions.
2. **Backend serves** — `curl $API/api/v1/health` → `status: ok` with non-zero counts.
3. **Frontend gates** — in this repo: `npx tsc --noEmit`, `npm test`, `npm run build`.
4. **Fixture mode (no API configured)** — `/research` shows the *Synthetic fixtures* badge, the
   data-source panel reports `RESEARCH_API_BASE_URL not set`, and the tables render the canonical
   seeded rows.
5. **Live mode (API configured)** — with `RESEARCH_API_BASE_URL` set, `/research` shows the
   *Python API* badge, the host and the backend's `schema_version`, and the same rows come from the
   API (not fixtures). No console errors, no failed requests.
6. **Interactions** — expand an opportunity row (observation timeline), change the league / minimum
   EV / status filters, switch a trade's status filter, and walk all four tabs.
7. **Production** — the deployed site passes 4–6 with the Vercel env vars set, and the deploy is
   green in Vercel.

## 4. Definition of the initial MVP

A publicly reachable SillySportsDash where:

- the sports board is live and self-explanatory (teams, state, opponent, time, TV, season context,
  provider health);
- the Research Lab presents active +EV opportunities, historical opportunities with observation
  timelines, demo/paper trades and simulated performance;
- every quantitative value comes from the Python backend (never re-derived in JavaScript), and
  synthetic vs live data is labelled honestly;
- the frontend can switch between fixtures and the live API with one server-side env var.

## 5. Safety nets

- Baseline tag **`v0.2.0`** (alias `good-baseline`) marks the verified combination; diff against it
  if a later change regresses the product.
- Fixtures are byte-identical copies of the backend's generated examples, so the deployed demo can
  never drift from the contract.
- If the API is unreachable at runtime, the section falls back to fixtures **and** says so in the
  data-source panel rather than pretending the data is live.

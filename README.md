# SillySportsDash

The web frontend for two things:

- **Board (`/`)**: live game state for tracked New York and Michigan teams, built from keyless
  public sources (see `docs/DATA_SOURCES.md`).
- **Research Lab (`/research`)**: a read-only view of the sports-market fair-value research
  backend. It covers opportunities, observation history, paper trades, simulated performance,
  runner monitoring and closing-line evidence.

**Stage: paper testing.** Every trade is simulated. Nothing in either repository places a
real-money order. The paper strategy (`ssd-paper-ev` 2.0.0) opens a simulated $10 position
whenever a fresh, liquid pregame Kalshi ask has positive expected profit after the fee. Typical
edges are under 2¢ per contract, so realized results need many settlements before they mean
anything. A short winning sample proves nothing.

Production: <https://sillysportsdash.com> (Vercel deploys `main` of
`github.com/jlbrady/Sports-app-dash` automatically). Companion backend, which owns all
quantitative logic, the runner, the database, deployment and backups:
**<https://github.com/jlbrady/novig-fair-value-research>**. Start with its README for the whole
system.

Authoritative architecture notes for this repo are in [`docs/AGENT_CONTEXT.md`](docs/AGENT_CONTEXT.md).

## How the pieces fit

```
Owls (Pinnacle odds) ─┐                       ┌─ SQLite research.db (events, markets,
Kalshi public API ────┴─> runner (Python, 60s) ┤   opportunities, observations, demo_trades)
                                               └─> read-only FastAPI  ──HTTPS──>  this Next.js app
                                                   162-243-122-231.sslip.io        (server-side fetch)
```

- The **runner** (backend) polls odds and Kalshi books, scores fair value, applies the paper
  strategy, opens simulated positions and settles them from Kalshi's finalized results.
- The **API** (backend) is GET-only.
- **This app** fetches the API only from server code (`lib/research/service.ts`) and formats
  values. It never recomputes edges, fees or P&L.

## Run locally

```bash
npm install
npm run dev                                   # http://localhost:3000; research reads the production API
RESEARCH_API_BASE_URL=http://127.0.0.1:8000 npm run dev              # or a local backend API
```

Environment variables (server-only; never use `NEXT_PUBLIC_*` for these; no secrets are needed):

| Name | Purpose |
| --- | --- |
| `RESEARCH_API_BASE_URL` | Research API base URL. Defaults to the hosted read-only API (`https://162-243-122-231.sslip.io`). |

Research pages read only `live` data. There is no synthetic fallback: if the API fails, a page
shows the last data this server received, labelled **Stale** with its age, or **Unavailable**.
The JSON files in `lib/research/fixtures/` are byte-identical copies of the backend's pinned
API examples and are used only by tests.

The board needs no variables.

## Validate

```bash
npx tsc --noEmit
npm test
npm run build
# browser check (needs a headless Chromium with --remote-debugging-port=9222):
node scripts/verify-ui.mjs url http://localhost:3000/research
```

There is no lint script.

**CI** (`.github/workflows/ci.yml`) runs `npm ci`, `tsc --noEmit`, `npm test` and `npm run build`
on Node 24 (npm 11, which wrote the lockfile) for every pull request and push to `main`. Merge only when it is green.

## Deploy

Open a PR, wait for CI and the Vercel preview check, then merge to `main`. Vercel builds and
deploys `main` automatically, so do not trigger a second deploy.
Confirm with `gh api repos/jlbrady/Sports-app-dash/deployments` or by loading
<https://sillysportsdash.com/research>. To roll back, revert the commit on `main`, or promote
the previous deployment in the Vercel dashboard. Backend deployment, runner start/stop, logs,
backups and restore are documented in the backend README.

## Reading the Research Lab

- **Raw edge**: the de-vigged fair probability minus the executable Kalshi ask. Positive raw
  edge alone is not an opportunity.
- **EV after fee**: fair − ask − fee per $1-payout contract, shown in cents. The fee is Kalshi's
  per-order fee at the $10 paper size. EV is an estimate, not a result. Rows recorded before
  scoring v2 (2026-11-14) also subtracted a 4¢ allowance stack.
- **Expected P&L**: contracts × EV at entry. It is italic and labelled *est.* everywhere. It is
  kept separate from realized P&L, and comparing the two is how the model is tested.
- **Reference line**: whether Pinnacle's main line or an alternate line priced the trade.
  Alternate lines carry more margin, so performance and CLV are split by line.
- **Assumed paper fill**: a simulated taker entry at the observed ask and displayed size. It is
  labelled as an assumption, not a confirmed execution.
- **Open position**: a simulated trade awaiting Kalshi's finalized result. No money is at risk.
- **Realized P&L**: computed only from settled simulated trades, net of the modelled fee. It
  shows "No settled trades" when the ledger is empty and "Unavailable" when the API is down. It
  never shows fixture numbers as results.
- **Closing-line evidence (CLV, `clv-v1`)**: for each candidate whose raw edge beat the fee,
  net CLV = closing fair price − entry ask − fee. This is evidence about whether the pricing
  method finds real edges, not trades and not P&L. It is only meaningful with at least 30
  closed events, and is labelled "insufficient sample" until then.
- **Freshness**: every page shows Live, Stale or Unavailable, "Updated Xs ago" and the age of the
  latest market data. Pages refresh in place every 30 s (paused while the tab is hidden)
  without losing filters or expanded rows.
- **Speed and caching**: API reads go through Next's shared data cache for 15 s and revalidate
  in the background (`RESEARCH_REVALIDATE_SECONDS` in `lib/research/client.ts`); the home board
  payload is cached for 60 s. Tab switches render from cache, and "Updated Xs ago" reports
  when the API produced the data, not when the page rendered.
- **Stale reference**: an opportunity whose latest Pinnacle price is not current keeps its row
  but is labelled "Stale reference", muted, sorted last and excluded from "EV > 0 after fee".
- **Withdrawn line**: a paper trade flagged by the backend (`entry_audit`) as priced from a
  Pinnacle alternate line that had been withdrawn. It still settles, but Results reports it
  separately under "By entry quality"; "By strategy version" compares strategy versions.

## Troubleshooting

| Symptom | Likely cause / fix |
| --- | --- |
| Research shows **Stale** or **Unavailable** | API down, slow (15 s timeout) or returning 5xx (one retry is made). Check `curl https://162-243-122-231.sslip.io/api/v1/health`, then follow the backend README. |
| Counts look capped at 200 | Should not happen: list reads page through the API and counts use the envelope `total`. |
| Monitoring says the heartbeat is stale | The runner is stopped or failing. Check runner status/logs per the backend README. |
| Closing-line counts are all "Awaiting close" | Normal until candidate games start. Closes are evaluated after the start. |
| Board team shows no data | An upstream public source changed. See `docs/DATA_SOURCES.md` and `docs/IMPROVEMENT_BACKLOG.md`. |

## Other docs

`AGENTS.md` (agent orientation), `docs/AGENT_CONTEXT.md` (architecture),
`docs/EV_API_INTEGRATION.md` and `docs/API_CONTRACT_REQUESTS.md` (backend contract),
`docs/INTEGRATION_STATUS.md`, `docs/IMPROVEMENT_BACKLOG.md`.

`index.html`, `app.js`, `data.js`, `styles.css` and `serve.ps1` are a retired prototype and are
not part of the app.

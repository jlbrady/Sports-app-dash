# SillySportsDash

The web frontend for two things:

- **Board (`/`)**: live game state for tracked New York and Michigan teams, built from keyless
  public sources (see `docs/DATA_SOURCES.md`).
- **Research Lab (`/research`)**: a read-only view of the sports-market fair-value research
  backend. It covers opportunities, observation history, paper trades, simulated performance,
  runner monitoring and closing-line evidence.

**Stage: paper testing.** Every trade is simulated. Nothing in either repository places a
real-money order. No live paper trade has yet cleared the strategy's cost and allowance
thresholds, so realized paper P&L is currently empty. A short winning sample would not prove an
edge.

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
npm run dev                                   # http://localhost:3000; research uses synthetic fixtures
RESEARCH_API_BASE_URL=https://162-243-122-231.sslip.io npm run dev   # research from the production API
RESEARCH_API_BASE_URL=http://127.0.0.1:8000 npm run dev              # or a local backend API
```

Environment variables (server-only; never use `NEXT_PUBLIC_*` for these; no secrets are needed):

| Name | Purpose |
| --- | --- |
| `RESEARCH_API_BASE_URL` | Research API base URL. Unset locally means fixtures. Unset on Vercel means the hosted API. |
| `RESEARCH_API_ENVIRONMENT` | `live` (default), `synthetic` or `all`, the backend data environment to request. |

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

## Deploy

Merge to `main`. Vercel builds and deploys automatically, so do not trigger a second deploy.
Confirm with `gh api repos/jlbrady/Sports-app-dash/deployments` or by loading
<https://sillysportsdash.com/research>. To roll back, revert the commit on `main`, or promote
the previous deployment in the Vercel dashboard. Backend deployment, runner start/stop, logs,
backups and restore are documented in the backend README.

## Reading the Research Lab

- **Raw edge**: the de-vigged fair probability minus the executable Kalshi ask. Positive raw
  edge alone is not an opportunity.
- **EV / expected return**: the backend's estimate per $1 payout after the fee and the
  allowance stack (uncertainty, latency, adverse selection, model risk). It is an estimate,
  not a result.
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
- **Live vs synthetic**: synthetic demo rows carry a *Synthetic* chip. If the API fails, list
  pages fall back to fixtures and the data-source panel says so.

## Troubleshooting

| Symptom | Likely cause / fix |
| --- | --- |
| Research shows "Synthetic fixtures" or an "…failed: This operation was aborted" banner | API down or slower than the 6 s timeout. Check `curl https://162-243-122-231.sslip.io/api/v1/health`, then follow the backend README. |
| Monitoring says the heartbeat is stale | The runner is stopped or failing. Check runner status/logs per the backend README. |
| Closing-line counts are all "Awaiting close" | Normal until candidate games start. Closes are evaluated after the start. |
| Board team shows no data | An upstream public source changed. See `docs/DATA_SOURCES.md` and `docs/IMPROVEMENT_BACKLOG.md`. |

## Other docs

`AGENTS.md` (agent orientation), `docs/AGENT_CONTEXT.md` (architecture),
`docs/EV_API_INTEGRATION.md` and `docs/API_CONTRACT_REQUESTS.md` (backend contract),
`docs/INTEGRATION_STATUS.md`, `docs/IMPROVEMENT_BACKLOG.md`.

`index.html`, `app.js`, `data.js`, `styles.css` and `serve.ps1` are a retired prototype and are
not part of the app.

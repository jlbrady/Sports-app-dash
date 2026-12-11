# SillySportsDash

The web frontend for:

- **Board (`/`)**: live game state for tracked New York and Michigan teams, built from keyless
  public sources (see `docs/DATA_SOURCES.md`).
- **Research Lab (`/research`)**: the sports-market fair-value research backend: opportunities,
  observation history, paper trades, simulated performance, runner monitoring and closing-line
  evidence.
- **Live trading (`/live`) and the header Paper | Live switch**: real-money trading on Kalshi,
  mirrored from the paper strategy by the backend's executor.
- **System (`/system`)**: end-to-end health of the server, pipeline, budget, API and website.

**Release: v1.0.0, "Live Trading Release - (Kalshi Supported)"** (2026-12-01; see
[`CHANGELOG.md`](CHANGELOG.md)). Paper trading always runs: the paper strategy (`ssd-paper-ev`
2.5.0) opens a simulated $10 position whenever a fresh, liquid pregame Kalshi ask has positive
expected profit after the fee. Real money is **OFF by default**; the owner turns it on with the
header switch (site password required) and the backend then places the same positions as real
Kalshi orders: $1 per order (trial), at most $100 lost per UTC day, 50 open positions.
Turning it off is one click on **Paper**. Typical edges are under 2¢ per contract and no edge is
demonstrated yet (closing-line value −0.74¢ ± 0.32¢ over 64 events at release), so a short
winning sample proves nothing.

Production: <https://sports.jamesbrady.dev> (`sillysportsdash.com` redirects there; Vercel deploys `main` of
`github.com/jlbrady/Sports-app-dash` automatically). Companion backend, which owns all
quantitative logic, the runner, the database, deployment and backups:
**<https://github.com/jlbrady/novig-fair-value-research>**. Start with its README for the whole
system.

Everyone signs in (owner decision 2026-12-11: every page and API needs sign-in; the owner account
can change things, the guest account (guest / guest) can only read). The owner shares the guest
login directly; it is not printed on the site.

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
- The **executor** (backend) mirrors fresh paper trades into real Kalshi orders when real
  money is switched on. Only it holds the Kalshi trade key.
- The **API** (backend) is GET-only except `POST /api/v1/live/control`, the arm switch.
- **This app** fetches the API only from server code (`lib/research/service.ts`,
  `lib/live/backend.ts`) and formats values. It never recomputes edges, fees or P&L, and it
  never calls Kalshi: the Paper | Live switch posts to its own route
  (`app/api/live/control/route.ts`), which checks the site password and then flips the
  backend's switch with `LIVE_CONTROL_TOKEN`.

## Run locally

```bash
npm install
npm run dev                                   # http://localhost:3000; research reads the production API
RESEARCH_API_BASE_URL=http://127.0.0.1:8000 npm run dev              # or a local backend API
```

Environment variables (server-only; never use `NEXT_PUBLIC_*` for these). Set them in Vercel →
Project → Settings → Environment Variables (Production), then **Redeploy**; changes do not apply
to an existing deployment.

| Name | Purpose |
| --- | --- |
| `RESEARCH_API_BASE_URL` | Research API base URL. Defaults to the hosted API (`https://162-243-122-231.sslip.io`). |
| `RESEARCH_API_TOKEN` | Sent as `X-Research-Token`; must equal the backend's `API_ACCESS_TOKEN`. Without it the site shows Offline. |
| `SITE_PASSWORD`, `SITE_USERNAME` (optional, default `owner`) | The owner account and the sign-in wall (`/login` or HTTP Basic, `proxy.ts`); with it on, the read-only guest account (guest / guest) exists too. Also the password the Paper | Live switch asks for; real money cannot be turned on without it. |
| `LIVE_CONTROL_TOKEN` | Must equal the backend's `LIVE_CONTROL_TOKEN` (32+ chars); lets the switch reach the backend. |

Locally none is required: without `SITE_PASSWORD` the site is open and the Live switch refuses
to turn on.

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
# with SITE_PASSWORD set every page needs sign-in: read as the guest
PROBE_BASIC_AUTH=guest:guest node scripts/verify-ui.mjs full
# the Paper | Live flow (owner only) against a LOCAL backend only:
PROBE_BASIC_AUTH=owner:<password> node scripts/verify-ui.mjs live-toggle
```

There is no lint script.

**CI** (`.github/workflows/ci.yml`) runs `npm ci`, `tsc --noEmit`, `npm test` and `npm run build`
on Node 24 (npm 11, which wrote the lockfile) for every pull request and push to `main`. Merge only when it is green.

## Deploy

Open a PR, wait for CI and the Vercel preview check, then merge to `main`. Vercel builds and
deploys `main` automatically, so do not trigger a second deploy.
Confirm with `gh api repos/jlbrady/Sports-app-dash/deployments` or by loading
<https://sports.jamesbrady.dev/research> (signed in). To roll back, revert the commit on `main`, or promote
the previous deployment in the Vercel dashboard. Releases are tagged (`v1.0.0`) and listed in
`CHANGELOG.md`. Backend deployment, the server (SSH, `.env`, containers, real-money commands),
backups and restore are in the backend's `docs/SERVER_OPERATIONS.md`.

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

## Live trading (`/live`)

- **Header switch**: **Paper** (real money off; paper trading always runs) or **Live** (real money
  on). **Live** opens a dialog with the limits and any safety gate that is not ready, and asks
  for the site password and a confirmation. **Paper** takes effect on one click. **Live !** in red
  means real money is switched on but the backend's executor cannot trade (offline, no key,
  server switch off).
- **Safety gates**: build, website control link, executor online, server switch, Kalshi trade
  key, real money switched on. All must be green for an order to be sent.
- **Daily loss limit**: the day's net realized loss (UTC) against $100; at the limit no new
  orders are sent until 00:00 UTC. Open positions can still settle.
- **Recent orders**: every signal the executor handled, including skipped ones and the reason.
  A cost marked `*` is not yet confirmed by Kalshi's fills.
- **Control log**: every switch on, switch off and automatic stop.

## Troubleshooting

| Symptom | Likely cause / fix |
| --- | --- |
| Research shows **Stale** or **Unavailable** | API down, slow (15 s timeout) or returning 5xx (one retry is made). Check `curl https://162-243-122-231.sslip.io/api/v1/health`, then follow the backend README. |
| Counts look capped at 200 | Should not happen: list reads page through the API and counts use the envelope `total`. |
| Monitoring says the heartbeat is stale | The runner is stopped or failing. Check runner status/logs per the backend README. |
| Closing-line counts are all "Awaiting close" | Normal until candidate games start. Closes are evaluated after the start. |
| Board team shows no data | An upstream public source changed. See `docs/DATA_SOURCES.md` and `docs/IMPROVEMENT_BACKLOG.md`. |
| Everything shows Offline / 401 | `RESEARCH_API_TOKEN` (Vercel) must equal the backend's `API_ACCESS_TOKEN`; Redeploy after changing it. |
| Live switch: "Set SITE_PASSWORD on Vercel first" | Set `SITE_PASSWORD` and Redeploy. |
| Live switch: "LIVE_CONTROL_TOKEN is not set on the website" | Set it on Vercel (same value as the server) and Redeploy. |
| Live switch: "cannot turn on real money: ..." | The backend names the closed gate; see the backend's `docs/SERVER_OPERATIONS.md` §11. |
| Live switch: "Too many wrong passwords" | Five wrong attempts lock this server instance for 10 minutes. |

## Other docs

`CHANGELOG.md` (releases), `AGENTS.md` (agent orientation), `docs/AGENT_CONTEXT.md` (architecture),
`docs/EV_API_INTEGRATION.md` and `docs/API_CONTRACT_REQUESTS.md` (backend contract),
`docs/INTEGRATION_STATUS.md`, `docs/IMPROVEMENT_BACKLOG.md`.

The original static prototype was removed on 2026-12-01.

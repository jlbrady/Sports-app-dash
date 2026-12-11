# SillySportsDash — Repository Context

Originally captured 2026-09-17 against `main` (`4d6fb20`); **revised after the 2026-09-18
improvement pass** (site header + navigation, Michigan football, ESPN/MGoBlue pipeline repairs,
per-source health, `/research` section, contract docs). Architecture sections below describe the
current state; `docs/IMPROVEMENT_BACKLOG.md` lists what is still open.

## Known-good baseline

Current release: tag **`v1.0.0`**, "Live Trading Release - (Kalshi Supported)" (2026-12-01):
the board, `/research`, `/system`, and `/live` with the header Paper | Live switch for the
backend's gated real-money executor (`CHANGELOG.md`). `npx tsc --noEmit` clean, `npm test` 230
passed / 3 network-gated skips, `npm run build` clean.

Earlier: tag **`v0.2.0`** (alias `good-baseline`, 2026-09-18) marks the verified working combination:

- board with header/nav, nine tracked teams including Michigan football with season context,
  repaired ESPN/MGoBlue/NBA data paths, provider health and the DST-correct time parser;
- `/research` with active opportunities, history, demo trades and performance, aligned to the
  Python API contract (v1) and verified end to end against the running local backend;
- `npx tsc --noEmit` clean, `npm test` 88 passed / 3 network-gated skips, `npm run build` emits all
  six user/API routes plus the observation proxy, and the deployed site matches this commit.

If a later change breaks the product, diff against this tag first.

---

## Application summary

SillySportsDash.com is a "sports control room" web app with two sections:

**Board (`/`)** — nine tracked teams: New York Yankees, Michigan Football, Michigan Basketball,
Michigan Hockey, New York Knicks, New York Rangers, Boston Red Sox, Boston Celtics, Boston Bruins.
Per team it shows:

- current game state (`live` / `upcoming` / `season-complete` / `source-error`),
- opponent, home/away, live score, kickoff time and TV/streaming assignments,
- which upstream source supplied each field (score / schedule / broadcast),
- season context where available (record, standing, AP ranking, last result),
- whether the data is fresh or served from a cached/degraded snapshot.

Since 2026-12-06 the home page is **Up Next** (`app/page.tsx` → `lib/home/snapshot.ts` →
`components/home/up-next.tsx`): one list, by day, of every game that matters — tracked teams
(from this board), open bets and the backend's active edges — folded into one row per game
(`lib/home/games.ts`), with channel chips linking to the streaming app
(`lib/sports/watch-links.ts`; inferred "usual" channels marked), a "▶ ppv.st" chip when
ppv.st's stream list has the game (`lib/home/streams.ts`), the real-money figures across the
top (links to `/live`), the team list, where to watch this week, real-money results and the
system roll-up. Blue/Navy colour picker (localStorage, `?theme=`). It refreshes with the
research pages' `useResearchRefresh` (30 s, paused while hidden). Read-only: it never touches
the arm switch. No fabricated data: when the trading backend is unreachable the money and edge
parts are empty and a notice says what failed; `lib/home/sample.ts` is served only by
`next dev` with `?sample=1`. Styled with CSS Modules (owner decision; see `AGENTS.md`).

From 2026-12-02 to 2026-12-06: the live or next game featured with where to watch; "This week"
grouped by Eastern day; team tiles; feed health in a collapsible footer (removed). The Board's
feeds are not part of `/system`.

Before 2026-12-02: KPI panels (live games, next windows, tracked teams, feed health), a league
filter, an attention queue, a source-ladder explainer and a **provider health** panel that reports
each upstream's status/parsed counts.

**Research Lab (`/research`)** — the frontend for the separate Python sports-market research
project: active +EV opportunities, historical opportunities with observation timelines, demo/paper
trades, and simulated performance. It always reads the live v1 Python API (default
`https://162-243-122-231.sslip.io`, overridable with `RESEARCH_API_BASE_URL`); fixtures are test-only; the live local path, including the
server-side observation-history proxy, was verified on 2026-09-18. See `docs/EV_API_INTEGRATION.md`,
`docs/INTEGRATION_STATUS.md`, `docs/API_CONTRACT_REQUESTS.md`.

**Live trading (`/live`, header Paper | Live switch)** — status and control for the backend's
real-money executor. The site has no accounts, database or persistence. Its only write path is
`POST /api/live/control`, which checks the site password (to turn real money on) and forwards
an arm/disarm to the backend; the website never calls Kalshi.

---

## Architecture

| Concern | Reality in this repo |
| --- | --- |
| Framework | Next.js `16.2.2`, **App Router** (no Pages Router, no React Router) |
| React | `19.2.0`; uses React 19 APIs including `useEffectEvent` |
| Language | TypeScript 5 (strict, `noEmit`), `moduleResolution: "Bundler"`, alias `@/*` → repo root |
| Build | `next build` (Turbopack). `next.config.ts` is empty apart from the type import |
| UI kit | MUI 7.3.9 (`@mui/material`, `@mui/icons-material`), Emotion, `@mui/material-nextjs` |
| Server HTML parsing | `cheerio` 1.0 (MGoBlue schedule cards; legacy line helpers) |
| Styling | MUI theme (`theme.ts`) + inline `sx`. Tailwind v4 is configured in PostCSS but unused |
| Charts | Hand-rolled SVG (`components/research/performance-chart.tsx`). No chart dependency |
| Package manager | `npm`; no lockfile committed, no `engines`/`packageManager` pin |
| Node | Verified on Node `24.15.0` / npm `11.12.1`; `@types/node` is `^20` |
| Tests | Vitest 3 (`environment: "node"`), `tests/**/*.test.ts` |
| Data providers | MLB Stats API, NHL API, NBA CDN + nba.com, ncaa.com, mgoblue.com, ESPN public web API |

Routes (all server-rendered on demand):

| Route | Implementation |
| --- | --- |
| `/` | `app/page.tsx` → `loadHomeSnapshot()` (live status, active edges, open paper trades, system health, board, ppv.st streams) → `UpNext` |
| `/api/dashboard` | `app/api/dashboard/route.ts` (GET, `?force=1` bypasses the cache) |
| `/api/research/opportunities/[opportunity_id]/observations` | server-side proxy to the Python observation-history endpoint |
| `/research` | strategy board: every strategy by tier (live, paper, testing, retired) with its closing-line evidence (`app/research/page.tsx`, `lib/research/strategies.ts`) |
| `/research/edges` | active opportunities (`app/research/edges/page.tsx`) |
| `/research/explorer` | every research report re-cut by league, market, book, price and timing, with a bar raised for the number of combinations on screen (`lib/research/explorer.ts`, backend `/api/v1/research/explorer`) |
| `/research/history` | historical opportunities + observation timelines |
| `/research/observations` | observation census, including unattached/rejected rows |
| `/research/trades` | demo/paper trades |
| `/research/performance` | simulated P&L summary + cumulative series |
| `/system` | end-to-end system health (`app/system/page.tsx`): server, storage, data pipeline, request budget, API and website checks |
| `/api/system/status` | overall status for the header's System dot (`app/api/system/status/route.ts`, never cached) |
| `/live` | real-money trading (`app/live/page.tsx`): switch state, safety gates, limits used today, positions, orders, control log |
| `/api/live/status` | backend `GET /api/v1/live/status`, never cached (`app/api/live/status/route.ts`) |
| `/api/live/control` | the Paper/Live switch (`app/api/live/control/route.ts`): owner-only (guest 403), same-origin POST; `{"mode":"live"}` needs the site password + confirm; `{"mode":"paper"}` needs nothing; forwards to backend `POST /api/v1/live/control` with `LIVE_CONTROL_TOKEN` |

`/` and `/api/dashboard` declare `runtime = "nodejs"` and `dynamic = "force-dynamic"`. The research
pages declare `dynamic = "force-dynamic"`. There is no `middleware.ts`, no `src/`, and no `public/`.

---

## Repository map

```text
Sports-app-dash/
  app/
    layout.tsx                  Root layout: next/font (IBM Plex Sans/Mono), MUI providers, AppHeader
    page.tsx                    "/" server component → loadHomeSnapshot → UpNext
    api/dashboard/route.ts      GET /api/dashboard[?force=1]
    research/
      layout.tsx                Research shell: hero, ResearchTabs, <main id="main-content">
      page.tsx                  Active opportunities (live status + KPIs + table + CLV)
      history/page.tsx          Historical opportunities
      trades/page.tsx           Demo trades
      performance/page.tsx      Performance summary + chart
  components/
    app-header.tsx              Site header/nav (Board, Research Lab), skip link, sticky, responsive
    home/                       Home page (Up Next): up-next.tsx (CLIENT), money-strip.tsx,
                                teams.tsx, watch-chips.tsx, CSS Modules
    app-theme-provider.tsx      CLIENT MUI ThemeProvider + CssBaseline
    research/
      lab/lab-shell.tsx         CLIENT lab frame in the home design: header, section links, Blue/Navy, MUI lab theme
      lab/strategy-board.tsx    CLIENT strategy board (filters, expandable rows)
      opportunities-table.tsx   CLIENT sortable/filterable table + observation timeline
      observations-table.tsx    CLIENT census/rejection table with decision filters
      trades-table.tsx          CLIENT demo-trade table
      performance-chart.tsx     SVG cumulative P&L chart + table fallback
      kpi-row.tsx               KPI panels
      live-status.tsx           Live/Stale/Unavailable, "updated Xs ago", market-data age
      section.tsx               Shared section frame and empty state
      status-chip.tsx           Shared status chip
  config/
    tracked-teams.ts            Source of truth for tracked teams: key, names, league, order,
                                league ids, ESPN sport path + team id, logo, brand colours, aliases,
                                schedule URL, default source mix
  lib/home/
    snapshot.ts                 Server-only loader for the home page (no sample fallback)
    games.ts                    One record per game; live/started/awaiting phases; stream match
    streams.ts                  ppv.st public stream list, 5-minute cache, failure → no chips
    format.ts                   Client-safe formatters (Eastern time, DST-correct day labels)
    sample.ts                   Invented layout data, `next dev` + ?sample=1 only
  lib/sports/
    types.ts                    Domain types incl. TeamSeasonContext/SeasonResult/SourceHealth
    service.ts                  Per-source fetch + 60s in-memory cache + Promise.allSettled
    reconcile.ts                Precedence merge, manual overrides, season context, stale/health
    source-helpers.ts           Alias matching, broadcast inference, live-or-next selection
    text-utils.ts               cheerio helpers, name normalization, record-noise stripping
    fetch-utils.ts              fetchJson/fetchText (timeout + UA), DST-correct ET time parsing
    sources/espn.ts             ESPN public web API: per-team record/schedule/rankings + candidates
    sources/mgoblue.ts          MGoBlue schedule cards (DOM selectors) + football line fallback
    sources/mlb.ts, nhl.ts, nba.ts, ncaa.ts
  lib/research/
    types.ts                    API DTOs (contract field names) + UI view models
    client.ts                   Server-side HTTP client for /api/v1 (envelope parsing, timeouts)
    adapter.ts                  DTO → view model: percentages, ET, labels, filters, sorting
    fixtures.ts                 Test-only copies of the backend's pinned API examples
    service.ts                  live API reads, paging, last-good cache (single entry point)
  data/manual-overrides.json    Hand-maintained broadcast overrides
  tests/                        Vitest suites (see "Testing")
  scripts/verify-ui.mjs         Headless-Chromium CDP probe: DOM facts, console, network, screenshots
  scripts/verify-integration.sh Seeds the sibling Python repo's synthetic store, serves it, builds
                                and starts this app against it, and asserts the labelled rows
  theme.ts, next.config.ts, postcss.config.mjs, tsconfig.json, vitest.config.ts
```

The original static prototype (`index.html`, `app.js`, `data.js`, `styles.css`, `serve.ps1`) was
deleted in the 2026-12-01 final review. Team configuration lives in `config/tracked-teams.ts`.

---

## Data flow (board)

```text
upstream providers
  MLB Stats API · NHL API · NBA CDN + nba.com · ncaa.com · mgoblue.com · ESPN site.web.api
        ↓  lib/sports/sources/*.ts   (fetchJson/fetchText: 5s timeout, cache: "no-store", browser UA)
        ↓  SourceSnapshot { source, stale, candidates, error?, parsedCount? }
        ↓  lib/sports/service.ts     (per-source 60s in-memory cache; Promise.allSettled;
                                      failures fall back to the last snapshot with stale + error)
        ↓  lib/sports/reconcile.ts   (precedence merge → DashboardTeam[] + sourceHealth[])
        ↓  DashboardPayload { generatedAt, teams, sourceHealth }
        ├─ app/page.tsx (first paint)
        └─ /api/dashboard → client polling / force refresh
        ↓  lib/home/snapshot.ts (with live status, edges, paper trades, streams) → UpNext
```

Precedence rules (`reconcile.ts`):

- Base candidate: state (`live` < `upcoming` < `final`), then source priority (official league
  sources `0`, ESPN `1`), then earliest start time.
- Score and schedule are chosen independently but only from candidates describing the same event
  (`matchesEvent`: same normalized opponent, or start within 6h with compatible home/away).
- Broadcasts: manual override > league/school page (`mgoblue`) > ESPN.
- Season context (`seasonContext`) comes from whichever candidate carries it (currently ESPN:
  record, standing, AP rank, recent results) and is attached even when no game is in the window.
- `sourceStatus` is `stale` only when a degraded source actually matters: a stale source with no
  candidate does **not** mark a team stale if another relevant source is reporting fresh data.
- A team is `source-error` only when a relevant source for its league failed and produced no
  candidate; otherwise "no game" is `season-complete` ("No upcoming game").

Provider health (`sourceHealth`) reports `ok | degraded | error` per source with `parsedCount`
(records parsed before the 7-day window) and `candidateCount`. This is what distinguishes "provider
is broken" from "nothing scheduled right now" — e.g. the NCAA source currently parses 0 records and
is reported as degraded rather than silently ignored.

### Source-specific notes

- **ESPN** (`sources/espn.ts`) uses `site.web.api.espn.com`; the legacy `site.api.espn.com` host is
  blocked (Akamai 403) from some networks. It fetches `/teams/{id}` + `/teams/{id}/schedule` per
  tracked team, enriches live candidates from the day's `/scoreboard`, and reads AP rankings for
  college teams. Per-team failures are isolated; the source only fails if every team fails.
- **MGoBlue** (`sources/mgoblue.ts`) parses SIDEARM game cards via `data-test-id` selectors. The old
  line-based parser assumed pretty-printed HTML and silently produced zero candidates on the
  minified pages; it is retained only as a fallback. Games whose kickoff time is unpublished (TBA)
  are kept with `startTime: null` rather than dropped.
- **NBA** (`sources/nba.ts`) treats the CDN scoreboard as best-effort so a blocked CDN still allows
  the nba.com schedule-page path to run.
- **NCAA** (`sources/ncaa.ts`) is currently dead (its embedded-JSON regex no longer matches); it
  returns no candidates without error and shows as `degraded` in provider health. See B-1.

---

## Data flow (research section)

```text
Python read API (contract v1, live rows only)
        ↓ lib/research/client.ts   (15 s timeout, one retry on 502/503/504)
lib/research/service.ts   (pages lists via `total`; last-good cache → "stale")
                                  ↓
                        lib/research/adapter.ts   (DTO → view model)
                                  ↓
                    app/research/** (server components)
                                  ↓
              components/research/** (client: tables, filters, chart)
```

- `RESEARCH_API_BASE_URL` (server-only) overrides the hosted API URL. Only `live` rows are read.
- There is **no synthetic fallback**. On failure a getter returns the last good response this
  server process holds (`source: "stale"`, with `fetchedAt`) or `data: null` (`unavailable`).
  `components/research/live-status.tsx` shows Live/Stale/Unavailable and the data's age.
- List getters page through the API (`fetchAllPages`) and counts use the envelope `total`, never
  `items.length` (the API caps a page at 200; production exceeded it on 2026-11-14).
- `components/research/research-auto-refresh.tsx` calls `router.refresh()` every 30 s while the
  tab is visible, so server components re-fetch without losing client state.
- Fixtures (`lib/research/fixtures/*.json`) are byte-identical copies of the backend's pinned
  examples, used only by tests. Components import view models only; never fixtures or DTOs.
- The frontend contains no quantitative logic: probabilities are decimals in `[0,1]` formatted for
  display, and `expected_return`/`net_pnl`/`return_fraction` are rendered exactly as received.

---

## State management

- Home (`/`): server-rendered snapshot, refreshed by `useResearchRefresh` (30 s, paused while
  hidden); client state is the filter, the open row and the Blue/Navy choice (localStorage).
- Old board (removed 2026-12-06): all state lived in `DashboardShell` (`data`, `isRefreshing`, `refreshError`,
  `selectedLeague`). Refresh runs through React 19 `useEffectEvent`, is applied inside
  `startTransition`, and is polled every 60s. No context/store/query library, no persistence, no
  URL state.
- Server cache: module-level in-memory cache in `lib/sports/service.ts` (60s TTL, per instance).
- Research section: server components fetch per request; client state is limited to table
  filters/sort/expanded rows inside `components/research/*`.

---

## Styling and visual system

- MUI dark theme with `cssVariables: true` (`theme.ts`). Palette: background `#050b14`, paper
  `#0b1424`, primary `#7dc4ff`, warning `#ffb454`, success `#3dd68c`, error `#ff6b7a`.
- Typography: IBM Plex Sans (`--font-body`) + IBM Plex Mono (`--font-mono`) via `next/font/google`;
  mono for numeric/KPI readouts; small uppercase overlines with wide tracking.
- Layout: CSS grid with `xs/sm/md/lg/xl` breakpoints, `maxWidth: 1600`, large radii (4–7) on panels.
- Per-team brand colours come from `config/tracked-teams.ts` and are applied with `alpha()`.
- Conventions to reuse: `Paper` panel → overline label → `h6` title → `body2` copy; `Chip` for
  status; `LinearProgress` for signal; `alpha()` tints; `Intl.DateTimeFormat` with
  `timeZone: "America/New_York"` plus an explicit `ET` suffix.

---

## Charts, tables and analytics components

- Board: `SummaryPanel` (KPI), `SourceHealthPanel` (provider status), `LinearProgress` confidence
  bars, `Chip` status pills, `ToggleButtonGroup` league filter, `Stack`/`Divider` attention queue.
- Research: sortable/filterable MUI tables (`opportunities-table.tsx`, `trades-table.tsx`),
  expandable observation timelines, KPI row, and a hand-rolled accessible SVG cumulative P&L chart
  with a table fallback.
- No charting or data-grid dependency exists; do not add one without a decision.

---

## Environment and configuration

- **Vercel Web Analytics** (owner request 2026-12-11): `<Analytics />` from `@vercel/analytics/next`
  in `app/layout.tsx` records page views (no cookies) once Analytics is enabled on the Vercel
  project. Its `/_vercel/` routes are outside the `proxy.ts` gate; they serve no site data.
- **Board: no environment variables.** All board sources are keyless.
- **Research: `RESEARCH_API_BASE_URL`** (server-only, optional) overrides the hosted API URL.
  Never prefix it with `NEXT_PUBLIC_`.
- **Sign-in wall: `SITE_PASSWORD`** (+ optional `SITE_USERNAME`, default `owner`) turns on the
  gate (`proxy.ts`, `lib/security/viewer.ts`). **Owner decision 2026-12-11: every page and API needs sign-in. The owner account can change things; the guest account (guest / guest) can only read.** (This replaced the 2026-12-06 decision
  that anyone could read.)
  - Signed out: only `/login`, `/api/auth/login`, `/api/auth/logout`, `robots.txt`, static assets
    and the icon answer. Pages redirect (303) to `/login?next=<path>`; APIs answer 401 JSON "Sign
    in required" (no `WWW-Authenticate`), for every method.
  - Guest (`lib/security/accounts.ts`; shared on purpose, so in code, not an env var, and never
    printed on the login page): GET/HEAD every page and read API. Any other method, and a forced
    `/api/dashboard?force=1`, answers 403 "Guest access is read-only". The UI shows the
    Paper/Live switch and the book switches disabled with that hint (`useCanChange()` in
    `components/viewer.tsx`), and the header shows "Guest" and a sign-out icon. The guest is off
    while the gate is off, and turned off if `SITE_USERNAME` is ever `guest`.
  - Owner: everything. Header shows "Owner" (never `SITE_USERNAME` itself).
  - Sign-in is at `/login` (signed HttpOnly session cookie, `lib/security/session.ts`: token
    `v2.<expires>.<t|s>.<o|g>.<HMAC>` with the role inside the signed payload; a pre-2026-12-11
    `v1` token is still accepted as the owner; 7 days, or 90 days renewed on each visit with
    "Trust this device", keeping the role) or HTTP Basic auth for scripts (`curl -u
    guest:guest` to read, `curl -u owner:…` to change). The 5-tries-per-10-minutes lockout
    (`lib/live/auth.ts`) counts owner attempts only: wrong attempts for username `guest` are not
    counted, and a guest sign-in never resets it.
  - `app/api/live/control` re-checks the owner role itself (guest 403 in either direction).
    `SITE_PASSWORD` is also the password the Paper/Live switch asks for again. Real money cannot
    be turned on without it.
- **`SESSION_SECRET`** (server-only, optional): mixed into the session signing key. Setting or
  changing it (or changing `SITE_PASSWORD`) signs out every device; then redeploy.
- **Real-money switch: `LIVE_CONTROL_TOKEN`** (server-only, 32+ chars) must equal the backend's
  `LIVE_CONTROL_TOKEN`; without it the switch answers 503. See backend `docs/LIVE_TRADING.md`
  for the owner activation checklist.
- **`RESEARCH_API_TOKEN`** (server-only) is sent as `X-Research-Token` when the backend sets
  `API_ACCESS_TOKEN`.
- No `.env`, `.env.local` or `.env.example` is committed. No `vercel.json`.
- Code-level configuration: `config/tracked-teams.ts`, `data/manual-overrides.json`,
  60s TTL in `lib/sports/service.ts`, timeouts in `lib/sports/fetch-utils.ts` and
  `lib/research/client.ts`.

---

## Deployment

- Git remote `github.com/jlbrady/Sports-app-dash`, branch `main`; Vercel default settings (no
  `vercel.json`, no custom build/install/output). Vercel runs `npm install` → `next build`.
- All six routes are dynamic Node functions; `/_not-found` is static. Nothing uses ISR.
- Constraints: serverless instances are ephemeral (the 60s cache is best-effort); upstream calls
  happen in the request path; research reads `RESEARCH_API_BASE_URL` (server-side), defaulting on
  Vercel to the hosted API `https://162-243-122-231.sslip.io`.
- `origin/codex-customizable-dashboard-preview` holds an unmerged board-preferences feature that
  touches `DashboardShell`/`tracked-teams`; reconcile before merging it.

---

## Testing, quality controls and commands

Verified 2026-09-18 on Node 24.15.0 / npm 11.12.1:

| Command | Status | Notes |
| --- | --- | --- |
| `npx tsc --noEmit` | ✅ clean | `tests/` is excluded from `tsconfig.json` |
| `npm test` (`vitest run`) | ✅ 88 passed, 3 skipped | 14 files; the 3 skipped are network-dependent (opt in with `ESPN_LIVE=1`); the fixture-parity suite skips unless the sibling Python checkout is present |
| `npm run build` | ✅ | `/`, `/api/dashboard`, `/research`, `/research/history`, `/research/trades`, `/research/performance`, observation proxy |
| `npm run start` + browser | ✅ | Board + all research routes render; no console errors; no horizontal overflow at 420px |
| lint | ❌ not available | No ESLint config or `lint` script (backlog B-5) |
| CI | ❌ none | No `.github/` workflows |

```bash
cd Sports-app-dash
npm install
npm run dev                 # http://localhost:3000
npm run build && npm run start
npm test
npx tsc --noEmit

# live upstream integration checks (network required)
ESPN_LIVE=1 npx vitest run tests/espn-live.integration.test.ts

# UI verification against a running server + DevTools endpoint on :9222
# (with SITE_PASSWORD set, sign in: PROBE_BASIC_AUTH=guest:guest to read, owner:<password> to change)
node scripts/verify-ui.mjs url http://localhost:3000/ http://localhost:3000/research

# point the research section at a local Python API
RESEARCH_API_BASE_URL=http://127.0.0.1:8000 npm run dev

# or run the whole local pair (synthetic seed + API + this app) and assert it, no env needed
scripts/verify-integration.sh --browser
```

Gotchas: `next build`/`next dev` rewrite `next-env.d.ts` and append `.next/dev/types` to
`tsconfig.json` include; `tsconfig.json` has `incremental: true`, so `tsconfig.tsbuildinfo` appears
at the repo root and is not gitignored.

---

## Feature ownership map

| Feature / behaviour | Route | Primary component | State | Data source | Utilities |
| --- | --- | --- | --- | --- | --- |
| Site header + navigation | all | `components/app-header.tsx` | `usePathname` | — | `app/layout.tsx` |
| Home first paint | `/` | `components/home/up-next.tsx` | server render | `lib/home/snapshot.ts` | `lib/home/games.ts` |
| Auto refresh | `/` | `UpNext` | `useResearchRefresh` (30 s) | `router.refresh()` | research/board caches |
| Team card (score, opponent, clock, watch) | `/` | `team-card.tsx` | — | per-league adapters | `source-helpers.chooseLiveOrNext` |
| Season context (record, standing, AP rank, last result) | `/` | `team-card.tsx` → `SeasonContextPanel` | — | ESPN `/teams/{id}`, `/rankings`, `/schedule` | `reconcile.pickSeasonContext` |
| Michigan football | `/` | football card + filter chip | — | ESPN CFB + MGoBlue football page | `sources/espn.ts`, `sources/mgoblue.ts` |
| Broadcast/watch row + overrides | `/` | `team-card.tsx` | — | mgoblue/ESPN/league feeds + `data/manual-overrides.json` | `normalizeBroadcasts`, `inferBroadcastKind` |
| Provider health panel | `/` | `source-health-panel.tsx` | derived | `DashboardPayload.sourceHealth` | `reconcile.buildSourceHealth` |
| Filters, Blue/Navy colours | `/` | `UpNext` | `useState` + localStorage | snapshot | `lib/home/games.ts` |
| Time parsing for schedule pages | — | — | — | MGoBlue/NCAA HTML | `fetch-utils.toIsoFromLocalText` (DST-correct) |
| Research opportunities | `/research` | `opportunities-table.tsx` | client filters/sort/expand | `lib/research/service.ts` | `adapter.ts` |
| Research history | `/research/history` | `opportunities-table.tsx` (history mode) | same | service | `adapter.ts` |
| Demo trades | `/research/trades` | `trades-table.tsx` | client filter/order | service | `adapter.ts` |
| Simulated performance | `/research/performance` | `performance-chart.tsx`, `kpi-row.tsx` | — | service | `adapter.toPerformanceView` |
| Data freshness labelling | `/research/*` | `live-status.tsx` | — | service `source`/`error` | `lib/research/client.ts` |
| System health | `/system`, header dot, `/research` summary card | `components/system/*` | — | `lib/system/service.ts` (backend `/api/v1/system/health` + a direct API probe + Board feed health) | `lib/system/view.ts` (website checks, roll-up: worst wins, unknown is never green) |

---

## Future Python API integration

The research section is already built against the backend contract; the remaining work is
configuration and verification, not design:

1. Backend ships its FastAPI read surface (`src/nfr/api`) and deterministic seed data.
2. Set `RESEARCH_API_BASE_URL` (server-only) and open `/research`.
3. The live-status bar shows "Live" with the update and market-data ages.
4. Record the result in `docs/INTEGRATION_STATUS.md`.

Supporting documents:

- `docs/EV_API_INTEGRATION.md` — endpoints, units, semantics, integration steps.
- `docs/API_CONTRACT_REQUESTS.md` — R-1…R-8 requests back to the backend (embedded event/market
  summaries, latest observation, peak edge, lifecycle reason, health fields, summary counts,
  selection display semantics, census-row scoping).
- `docs/INTEGRATION_STATUS.md` — convergence checklist and current milestone.
- Backend contract of record: `novig-fair-value-research/docs/PERSISTENCE_AND_API_SPEC.md`.

Rules: the backend owns fair probability, edge, EV, opportunity lifecycle, settlement and P&L; the
frontend owns layout, navigation, tables, charts, filtering, formatting, adapters and view models.
Never re-derive quantitative values in JavaScript, and never call the Python API from the browser.

---

## Important technical risks

**High impact**

1. **Upstream dependence is unofficial.** Every board source is a public endpoint or HTML scrape
   with no schema validation and thin test coverage. Provider health now makes a dead provider
   visible, but a markup change still degrades a team until someone repairs the adapter.
2. **Two providers are blocked from some networks.** `cdn.nba.com` and `site.api.espn.com` return
   Akamai 403 here. ESPN is fixed by using `site.web.api.espn.com`; NBA still depends on the CDN
   scoreboard and nba.com pages, so NBA teams can show `source-error` (Knicks/Celtics do here).
   Verify from Vercel before assuming production behaves the same.
3. **The NCAA source is dead.** `sources/ncaa.ts` finds no embedded JSON endpoint, so it parses 0
   records. Michigan basketball/hockey are covered by ESPN + MGoBlue; the source itself needs a
   rewrite or retirement (backlog B-1).
4. **Research production depends on one hosted API.** Since 2026-11-14 the read-only API is hosted at
   `https://162-243-122-231.sslip.io`. On Vercel, `lib/research/service.ts` falls back to that URL
   when `RESEARCH_API_BASE_URL` is unset. If the API is down or slow (15 s timeout, one retry),
   pages show the last good data labelled Stale, or Unavailable; never synthetic fixtures.

**Medium impact**

5. **No shared cache / request coalescing.** The 60s cache is per instance, so Vercel scales upstream
   traffic with instance count.
6. **No reproducible install, lint or CI.** No lockfile/lockfile policy, no ESLint, no workflows; the
   gates are `tsc`, Vitest and the build.
7. **Fixture drift risk in the research section.** Fixtures mirror the contract today; every fixture
   field must stay either API-supplied or adapter-derived (`tests/research-fixtures.test.ts` guards
   the trade maths and series, and `docs/API_CONTRACT_REQUESTS.md` tracks the gaps).
8. The old `DashboardShell` was removed 2026-12-06 (home is Up Next); the unmerged
   `codex-customizable-dashboard-preview` branch touches the same file.

**Low impact**

9. Missing favicon/icon metadata (`/favicon.ico` 404) and hot-linked team logos with no fallback
   when a CDN is blocked (backlog B-4).
10. ppv.st (stream links) is an unofficial site with an undocumented API; it can vanish or change shape (the chips then disappear).
11. Tailwind/PostCSS configured but unused; `tsconfig.tsbuildinfo` not gitignored.

---

## Document map

| File | Purpose |
| --- | --- |
| `AGENTS.md` | Short orientation for automated agents |
| `docs/AGENT_CONTEXT.md` | This document — architecture, flows, conventions, risks |
| `docs/DATA_SOURCES.md` | Verified inventory of every data source, credentials and status codes |
| `docs/research-notes/michigan-football-sources.md` | Football endpoints, field paths, selectors |
| `docs/EV_API_INTEGRATION.md` | Research backend contract reference and integration steps |
| `docs/API_CONTRACT_REQUESTS.md` | Frontend requests back to the Python backend (R-1…R-8) |
| `docs/INTEGRATION_STATUS.md` | Fixtures ↔ live API convergence status |
| `docs/IMPROVEMENT_BACKLOG.md` | Open findings by priority |
| `README.md` | What the product is and how to run/validate it |

Artifacts produced by the 2026-09-18 pass: the header/nav, Michigan football (config + ESPN/MGoBlue
data + season context on cards), ESPN host fix, MGoBlue DOM parser, provider health, DST-correct ET
parsing, a11y/resilience fixes, the `/research` section, the four contract/backlog documents and
`scripts/verify-ui.mjs`. Transient files (`node_modules`, screenshots, `tsconfig.tsbuildinfo`,
Next's `next-env.d.ts`/`tsconfig.json` rewrites) were kept gitignored or reverted.

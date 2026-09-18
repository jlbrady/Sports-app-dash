# SillySportsDash improvement backlog

Findings from the long-running improvement pass that are worth doing but were not completed
during this run. Grouped by importance, not by polish. Each item says why it is still open.

## Important

### B-1 — The NCAA scoreboard source is structurally dead
`lib/sports/sources/ncaa.ts` looks for an embedded `"json":["https://sdataprod.ncaa.com/..."]`
endpoint that no longer appears on ncaa.com scoreboards (they now embed a GraphQL persisted query).
It returns zero candidates **without error**, so feed health looks clean while the source does
nothing. Michigan basketball/hockey are currently covered by ESPN (`site.web.api.espn.com`) and
the repaired MGoBlue page parser, so no user-visible data is missing today; the source itself is
dead weight. Options: rewrite against the embedded GraphQL query, or retire `ncaa.ts` and promote
ESPN/MGoBlue as the primary college sources. Evidence: `docs/DATA_SOURCES.md` §4.

### B-2 — Edge-network 403s on two providers
`cdn.nba.com` and `site.api.espn.com` return Akamai 403 HTML from this network. The ESPN adapter
now uses `site.web.api.espn.com`, and NBA schedule pages (`www.nba.com`) answer 200, so the app
covers both sports. Unverified: whether Vercel sees the same 403s. If it does, NBA live scores
will depend on the nba.com HTML fallback. Action: verify from a deployed preview and, if blocked,
add a second NBA endpoint (e.g. a scoreboard reachable from Vercel) behind the same adapter.

### B-3 — No shared cache and no in-flight de-duplication
`lib/sports/service.ts` caches per server instance for 60s. On Vercel, every warm instance keeps
its own copy and concurrent requests can each trigger upstream fan-out. A shared cache
(Vercel KV/Redis) or request coalescing would cut upstream load and cold-start fan-out. Not urgent
at current traffic; becomes important if the research section adds polling.

### B-4 — Resolved: icon metadata and logo fallback
`app/icon.svg` provides the app icon/favicon metadata, and `TeamCard` now supplies an accessible
initials fallback that MUI Avatar renders when a third-party logo request fails. The NBA CDN still
fails from this network, so the fallback is exercised in local browser verification rather than
hidden behind a retry loop.

### B-5 — No lint/format/CI gate
There is no ESLint/Prettier config, no `lint` script and no CI. A change is gated only by
`tsc`, Vitest and the build. Adding ESLint + a GitHub Actions workflow would protect the larger
surface that now exists (sports adapters, research section, header).

## Worthwhile

### B-6 — Surface per-source health in the UI
`DashboardPayload.sourceHealth` (added this run) reports `ok | degraded | error`, parsed record
count and candidate count per source, which now distinguishes "provider is broken" from "nothing
scheduled". The board's "Source ladder" panel still shows static copy; rendering live per-source
status chips there would make feed health actionable.

### B-7 — Richer Michigan football context
Verified but unused ESPN endpoints: `/teams/130/statistics`, `/teams/130/roster`,
`/summary?event=<id>` (boxscore, drives, leaders, gameInfo) and `sports.core.api.espn.com` odds.
Venue, opponent records, AP/Coaches trend and post-game leaders would deepen the football card and
are documented in `docs/research-notes/michigan-football-sources.md`.

### B-8 — Football presentation depth
The card currently shows the next game, record, standing, ranking and last result. Showing the next
three games (and last three results) would use space that already exists on the card and give the
section a real "season" feel. Requires a compact layout decision, not more data.

### B-9 — Census observations have no UI
The backend persists census observations (opportunity_id = NULL) that never produced an edge. The
research section intentionally shows opportunity-scoped history only. A future "market census" view
would need a market-scoped observations endpoint (see `docs/API_CONTRACT_REQUESTS.md` R-8).

### B-10 — Customizable dashboard branch is unmerged
`origin/codex-customizable-dashboard-preview` adds a board-preferences feature
(`lib/dashboard/board-preferences.ts`, larger `DashboardShell`). It is not in `main` and was not
merged during this run because the shared header/football work touches the same files. Decide
whether to merge, rebase or drop it before further `DashboardShell` restructuring.

## Future

### B-11 — Resolved locally: research section wired to the v1 API
The backend v1 read surface is implemented; `RESEARCH_API_BASE_URL` selects it, fixtures remain the
offline fallback, and `scripts/verify-integration.sh --browser` exercises the real local path,
including monitoring and observation history. Production still needs a hosted API URL and Vercel
environment configuration.

### B-12 — Tertiary cross-check source for schedules
TheSportsDB (public test key) can serve as a cheap third source for next-event confirmation. Low
value while ESPN + MGoBlue both work; listed in `docs/DATA_SOURCES.md` §7 as recommendation 7.

### B-13 — Deployment verification
There is no Vercel project link or CLI auth in this environment, so no deploy was attempted.
A future task with Vercel access should verify the Node runtime, the 403-blocked providers and
function cold-start latency from the deployed environment.

# Changelog

Versions are git tags on `main` (`vX.Y.Z`) and GitHub Releases, released together with the
backend ([`jlbrady/novig-fair-value-research`](https://github.com/jlbrady/novig-fair-value-research))
when they ship together.

## Unreleased

### Added

- **Vercel Web Analytics** (owner request 2026-12-11): page views through `@vercel/analytics`
  (`<Analytics />` in the root layout; no cookies). Vercel's `/_vercel/` routes are left outside
  the sign-in gate so the page-view beacon works. Counts appear once Analytics is enabled in the
  Vercel project.

### Changed

- **Everyone signs in** (owner decision 2026-12-11: every page and API needs sign-in; the owner
  account can change things, the guest account (guest / guest) can only read). Signed out,
  pages redirect to `/login` and APIs answer 401. The guest sees everything visitors used to
  see, with every control disabled ("Guest access is read-only") and 403 for any change; the
  owner keeps everything. Sessions carry the role (`v2` token); sessions from before stay
  signed in as the owner. Wrong guest passwords never count toward the owner's lockout. The
  guest credentials are not printed on the login page. Replaces the 2026-12-06 entry below.

### Changed

- **Times in the viewer's own time zone** (owner request 2026-12-06), site-wide: home, Research,
  System and Live. The browser reports its zone into the `ssd-tz` cookie
  (`components/time-zone.tsx`) so server-rendered times match (`lib/time-zone-server.ts`);
  labels say which zone ("1:00 PM ET", "10:00 AM PT"). US Eastern until known, and when the
  browser reports plain UTC (Firefox fingerprinting protection). The Live page's "Today (UTC)"
  now says when the day resets, in the viewer's zone.

### Changed

- **Readable without signing in; every change needs sign-in** (owner decision 2026-12-06).
  Visitors may read every page and read API; the Paper/Live switch, the book switches and a
  forced board rebuild need the owner's session (or Basic auth). The switch route re-checks
  sign-in itself. Visitors see the switches disabled and a Sign in icon in the header. Anyone
  with the URL can now see balances, bets and system details; crawlers are still asked to stay
  out (`robots.txt`, `X-Robots-Tag`).

### Changed

- **Home page (`/`) is now Up Next** (owner's pick of the 2026-12-06 prototypes): one list, by
  day, of every game that matters — favourite teams, open bets and the model's edges — with a
  live ticker, the real-money figures across the top (each linking to `/live`), your teams with
  record and last five, where to watch this week, real-money results and system health. Blue
  or Navy colours (picked in the filter bar, remembered per device, `?theme=navy`). Read-only:
  the Paper/Live switch stays in the header and on `/live`. While real money is off, open paper
  trades show as outlined "paper" chips; real money is solid. Games that started without a
  feed saying they're live show "Started", then "Awaiting result", never "Live".
- Channel chips open the app that streams each channel; a channel assumed from the team's usual
  network is marked "usual".
- Removed the old board components (`dashboard-shell.tsx`, `components/board/*`,
  `source-health-panel.tsx`, `lib/sports/board-view.ts`); feed health stays on `/system`.

### Added

- **ppv.st stream links** (owner request 2026-12-06): a "▶ ppv.st" chip on a game when
  ppv.st's public stream list (`lib/home/streams.ts`, read at most every 5 minutes) has the
  same two teams starting within 6 hours. Opened in a new tab with no referrer. ppv.st is an
  unofficial stream site, not a licensed broadcaster; a failure just hides the chips.

### Changed

- The best-venue strategy is now a $10 paper strategy (backend `ssd-paper-ev-best` 1.1.0); copy
  updated.

### Added

- **Book selector on Research** (Kalshi · Novig · ProphetX · All books, kept in the URL as
  `?book=` and across tabs): opportunities, paper trades, results, history and observations for
  each book, with a sortable Book column. Kalshi sends exactly the requests it always did.
- **Best-venue strategy panel** on Results: entries, open/settled, realized P&L and the average
  margin over the next-best book, per book; every position with the other books' offers at
  entry (backend PR: trades expose `venue`, `fee_basis`, `venue_ref`, `entry_alternatives`).

### Changed

- **Board (`/`) rebuilt**: the live or next game first, with where to watch; this week's games
  grouped by day (Eastern), each channel a link to the app that streams it, plus the ESPN
  gamecast; compact team tiles with record, standing or ranking, recent form and next game;
  feed health is a collapsible footnote. League filter kept.
- **New logo** (`app/icon.svg`, `components/brand-mark.tsx`).
- **Every table sorts by its columns** (research, performance, CLV, observations, `/live`
  orders, `/system` processes and containers): click once to sort, twice to flip, a third time
  for the server's order; labels such as "52.0¢", "−$1.23" and "3m 10s" sort by value.
- **`/system` no longer includes the Board's sports feeds**: board data cannot affect the
  research/trading platform's status.

### Fixed

- NCAA scoreboard: ncaa.com now embeds three data URLs; the parser picked none, so the feed
  always listed 0 games.
- NBA: removed the cdn.nba.com scoreboard, which answers 403 to data-centre networks (a
  permanently "degraded" feed); ESPN supplies the live score.
- Channels: ESPN's home/away markets are read, so an opponent's local channel ("MyMi", "Bucks
  App" on a Knicks game) is no longer shown as national; a pro team with no listed feed shows
  its regional network as its "usual channel" (MSG, NESN, YES, NBC Sports Boston).
- Teams with no game this week keep their record and recent results.
- mgoblue.com gets 12 s instead of 5 s before a Michigan card falls back to cache.

## v1.0.0: Live Trading Release - (Kalshi Supported) (2026-12-01)

The first clean live release: the website half of real-money trading on Kalshi.

### Added

- **Header Paper | Live switch** (#23). **Live** opens a dialog showing the limits ($1 per
  order for the trial, $100 per UTC day, 50 open) and any safety gate that is not ready, and
  requires the site password and an explicit confirmation, both checked on the server.
  **Paper** is one click with no password. **Live !** in red means real money is on but the
  executor cannot trade.
- **`/live` page**: the switch's state, safety gates, today's P&L and the daily loss meter,
  open positions against the cap, worst-case open loss, positions, recent orders (including
  skipped signals and why) and the control log. Refreshes every 10 s.
- **`POST /api/live/control`**: same-origin only, constant-time password check with a
  5-attempt lockout and a delay after a wrong password, the password never forwarded, and the
  backend called with the server-only `LIVE_CONTROL_TOKEN`.
- **`GET /api/live/status`**: never cached; an unreachable backend shows as an error, never as
  Paper.
- `scripts/verify-ui.mjs`: `/live` route, `live-toggle` scenario, `PROBE_BASIC_AUTH`.
- Documentation: README (live trading, environment variables, troubleshooting), this
  changelog, `docs/AGENT_CONTEXT.md`.

### Changed

- The owner gate's constant-time comparison moved to `lib/security/constant-time.ts`, shared
  by `proxy.ts` and the switch (same behavior).
- Navigation adds **Live**; nav labels collapse to icons on phones.

### Requires (Vercel, Production)

`SITE_PASSWORD`, `RESEARCH_API_TOKEN` (= backend `API_ACCESS_TOKEN`) and `LIVE_CONTROL_TOKEN`
(= backend `LIVE_CONTROL_TOKEN`), then Redeploy.

### Tests

230 tests (79 added in this release): password and origin checks with lockout, both route
handlers against a mocked backend, view helpers, server rendering, and a scan that fails if a
client component names a secret or the site references a venue.

## v0.2.0 (2026-09-18)

Known-good baseline: board with header and navigation, nine tracked teams, repaired data
paths, provider health, and `/research` aligned to the backend API contract v1. Later
unversioned work (2026-09-18 → 2026-12-01, PRs up to #22): Research Lab pages, closing-line and
maker panels, caching and freshness labels, the System page, soccer three-way display, and the
owner gate with security headers.

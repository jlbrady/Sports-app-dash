# Changelog

Versions are git tags on `main` (`vX.Y.Z`) and GitHub Releases, released together with the
backend ([`jlbrady/novig-fair-value-research`](https://github.com/jlbrady/novig-fair-value-research))
when they ship together.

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

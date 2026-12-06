# Hard rules for AI assistants in this repository

Read `AGENTS.md` and `docs/AGENT_CONTEXT.md` before changing code.

- This site displays a research system with **paper trading** and an owner-gated
  **real-money switch** (`/live`, header Paper/Live toggle; backend `docs/LIVE_TRADING.md`).
  The website never calls a venue: it only flips the backend's arm switch through
  `app/api/live/control/route.ts`. Never add a venue call, never let real money be turned ON
  without the site password re-entered server-side, never make turning it OFF harder, and
  never weaken the same-origin check or the password lockout in `lib/live/auth.ts`.
- Never expose credentials: no `NEXT_PUBLIC_*` secrets, no tokens in client components,
  responses or logs. `RESEARCH_API_TOKEN`, `RESEARCH_API_BASE_URL`, `SITE_PASSWORD`,
  `SITE_USERNAME`, `SESSION_SECRET` and `LIVE_CONTROL_TOKEN` are server-only (`tests/ui-live.test.ts` checks
  client components never name them).
- The site is **readable without signing in; every change needs sign-in** (owner decision
  2026-12-06). Never weaken that: `proxy.ts` lets visitors GET/HEAD only (no forced
  `/api/dashboard?force=1`), `app/api/live/control` re-checks sign-in itself, and
  `lib/security/viewer.ts` is the one sign-in check. Never add a write route, server action or
  GET with side effects that a visitor could reach, and never weaken the signed login session
  (`lib/security/session.ts`: HttpOnly cookie, 7 days or 90 days renewed on use for a trusted
  device, owner request 2026-12-02) or the security headers in `next.config.ts`.
- Never spend money or raise a recurring cost (Vercel plan, paid APIs). Ask the owner.
- Validate with `npx tsc --noEmit`, `npm test` and `npm run build`.

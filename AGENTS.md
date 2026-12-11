# Agent notes for SillySportsDash

Before substantial changes, read [`docs/AGENT_CONTEXT.md`](docs/AGENT_CONTEXT.md). It documents the
architecture, routes, data flow, state, styling conventions, deployment model, and known risks.

- The Next.js app lives in `Sports-app-dash/`; run all commands from there.
- Do not trust `README.md` over `docs/AGENT_CONTEXT.md`.
- Follow existing patterns: server-side data access under `lib/`, route handlers under
  `app/api/`, client components in `components/`, MUI theme + `sx` styling, shared types in
  `lib/*/types.ts`. Do not add a second styling, state, or data-fetching system. Exception
  (owner decision 2026-12-06): the home page (`/`, `components/home/*`) is styled with CSS
  Modules (`home.module.css`, `up-next.module.css`) in its own design, not the MUI theme. The
  research lab (owner, 2026-12-08: "more in line with the updated homepage") uses the same design:
  its frame and strategy board are CSS Modules on the home colours (`components/research/lab/*`),
  and its MUI pages run on a matching theme (`lib/research/lab-theme.ts`) with the shared Blue/Navy
  choice (`components/home/use-shade.ts`).
- Access: Owner decision 2026-12-11: every page and API needs sign-in. The owner account can change things; the guest account (guest / guest) can only read. Every page and API is behind `proxy.ts`; gate changes on `canChange` from
  `lib/security/viewer.ts` (server) or `useCanChange()` from `components/viewer.tsx` (UI), never
  on "signed in". Scripts sign in with HTTP Basic (`curl -u guest:guest` to read).
- Keep all external API calls server-side. Do not expose credentials through `NEXT_PUBLIC_*`.
- A separate Python research backend will own quantitative semantics (opportunities, trades, P&L).
  Do not duplicate that logic in this repo.
- The research section (`/research`, `lib/research/**`, `components/research/**`) is contract-aligned
  with that backend: read `docs/EV_API_INTEGRATION.md` and `docs/INTEGRATION_STATUS.md` before
  changing it, keep API DTOs separate from view models, and add any missing backend field to
  `docs/API_CONTRACT_REQUESTS.md` instead of inventing one.
- Validate before finishing: `npx tsc --noEmit`, `npm test`, `npm run build` (there is no lint
  script). Check `/` and `/api/dashboard` when data or UI behavior changes, and use
  `node scripts/verify-ui.mjs <url>` for browser verification of `/` and `/research`.

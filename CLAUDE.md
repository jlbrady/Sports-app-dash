# Hard rules for AI assistants in this repository

Read `AGENTS.md` and `docs/AGENT_CONTEXT.md` before changing code.

- This site displays a **paper-trading** research system. Never add anything that places,
  amends or cancels an order, or that calls a venue's trading endpoints.
- Never expose credentials: no `NEXT_PUBLIC_*` secrets, no tokens in client components,
  responses or logs. `RESEARCH_API_TOKEN`, `RESEARCH_API_BASE_URL`, `SITE_PASSWORD` and
  `SITE_USERNAME` are server-only.
- Never weaken `proxy.ts` (owner gate) or the security headers in `next.config.ts`.
- Never spend money or raise a recurring cost (Vercel plan, paid APIs). Ask the owner.
- Validate with `npx tsc --noEmit`, `npm test` and `npm run build`.

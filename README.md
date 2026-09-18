# SillySportsDash

Live sports operations board for New York and Michigan teams, plus a research-lab section for a
forthcoming quantitative sports-market backend.

## What it does today

- **Board (`/`)** — one page, eight→nine tracked teams (Yankees, Michigan Football, Michigan
  Basketball, Michigan Hockey, Knicks, Rangers, Red Sox, Celtics, Bruins) with live/next game
  state, opponent, score, kickoff, TV/streaming, per-field source attribution, season context
  (record, standing, AP rank, recent results) and feed health.
- **Research Lab (`/research`)** — active +EV opportunities, historical opportunities, demo/paper
  trades and simulated performance. Currently driven by deterministic synthetic fixtures behind a
  server-side adapter that will switch to the Python API when `RESEARCH_API_BASE_URL` is set.

Data comes from keyless public sources — MLB Stats API, NHL API, NBA CDN/nba.com, ncaa.com,
mgoblue.com and the ESPN public site API (see `docs/DATA_SOURCES.md`).

## Run it locally

```bash
npm install
npm run dev      # http://localhost:3000 — research section runs on fixtures

# to render the research section from the Python backend instead:
RESEARCH_API_BASE_URL=http://127.0.0.1:8000 npm run dev
```

## Validate

```bash
npx tsc --noEmit
npm test
npm run build
```

There is no lint script/ESLint config in this repository.

## Documentation

- `AGENTS.md` — orientation for automated agents.
- `docs/AGENT_CONTEXT.md` — architecture, data flow, state, styling, deployment, risks.
- `docs/DATA_SOURCES.md` — every data source, verification status and credential requirements.
- `docs/EV_API_INTEGRATION.md` — the research section's backend contract reference.
- `docs/API_CONTRACT_REQUESTS.md` — frontend requests to the Python research backend.
- `docs/INTEGRATION_STATUS.md` — fixtures ↔ live API convergence status.
- `docs/IMPROVEMENT_BACKLOG.md` — known gaps and their priority.

## Legacy

`index.html`, `app.js`, `data.js`, `styles.css` and `serve.ps1` are a retired zero-dependency
prototype. They are not part of the Next.js app and should not be edited.

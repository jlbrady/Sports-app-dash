# Data sources registry — SillySportsDash

Verification pass: **2026-09-17 ~22:40–22:55 ET**, from this development container
(`/home/james-brady/projects/silly-sports-dash`), using `curl`-equivalent Python `urllib` and
Node 24 with the repository's own `cheerio`. Every status code below was observed on that machine
on that date unless a row says "unverified".

Legend

| Marker | Meaning |
| --- | --- |
| **INTEGRATED** | Wired into `lib/sports/service.ts` today. |
| **CANDIDATE** | Reachable and no-credential; recommended for integration. |
| **DEAD** | Wired in, but the parser/endpoint no longer produces candidates against today's upstream markup. |
| **BLOCKED** | HTTP 403/406 from this network; code may still fail in production too. |
| **KEYED** | Free or paid tier requires an API key we do not have. |

---

## Summary table

| Source | Data | Leagues | Auth | Rate limits | State | Role / reliability |
| --- | --- | --- | --- | --- | --- | --- |
| MLB Stats API (`statsapi.mlb.com`) | Schedule, scores, broadcasts, standings, boxscore, people | MLB | None | Undocumented; public fair-use | INTEGRATED | Official, stable, richest MLB source. |
| NHL API (`api-web.nhle.com`) | Schedule, scores, broadcasts, standings, scoreboard, rosters, club stats | NHL | None | Undocumented; public fair-use | INTEGRATED | Official, stable. |
| ESPN web API (`site.web.api.espn.com`) | Scoreboard, team schedule, rankings, standings, news, roster, team stats, game summary/boxscore, odds | MLB, NBA, NHL, MBB, M hockey, CFB, basically all | None | Undocumented; unofficial | **CANDIDATE — highest value** | Unofficial but stable JSON; the only working structured source for college teams here. |
| ESPN core API (`sports.core.api.espn.com`) | Entity documents, events, odds items | All ESPN leagues | None | Undocumented | CANDIDATE | Deeper/link-following companion to the web API. |
| ESPN site API (`site.api.espn.com`) | Same shape as web API | All | None | — | **BLOCKED (403 here)** | Used by `espnFallback.ts` today; dark from this network. |
| NBA CDN (`cdn.nba.com`) | Scoreboard/live JSON, logos | NBA | None | — | **BLOCKED (403 here)** | `nba.ts` primary source; Akamai denies this client. |
| nba.com schedule pages | JSON-LD `SportsEvent` entries | NBA | None | — | INTEGRATED (HTML scrape) | 200, but only a single upcoming game per team and no reliable opponent/broadcast detail. |
| ncaa.com scoreboards (`www.ncaa.com`) | Scoreboard app shell + embedded GraphQL pointer | MBB, M hockey, FBS FB | None | — | **DEAD** | The adapter's `"json":["https://sdataprod.ncaa.com…"]` pattern no longer matches any of the three scoreboards. |
| NCAA Data API (`sdataprod.ncaa.com`) | GraphQL persisted queries (scoreboard, conferences) | NCAA | None | Undocumented | CANDIDATE (unverified schema) | Requires reimplementing the query contract; ESPN is cheaper. |
| MGoBlue (`mgoblue.com`) | Schedules, results, scores, TV/radio, venue, team record | Michigan FB/MBB/hockey | None | — | **DEAD (reachable, parser broken)** | Nuxt page renders one long text node; the line-based parser matches nothing. Stable DOM hooks exist. |
| TheSportsDB (`thesportsdb.com`, key `3`) | Next events per league, team search | NBA, NFL, MLB, NHL, NCAA | Public test key `3` | Free tier limited | CANDIDATE (supplementary) | Useful as a secondary confirmation; shallow details, no live scores. |
| Wikipedia / Wikidata REST | Season summaries, team metadata | All | None | Reasonable | CANDIDATE (enrichment) | Good for "season context" copy; not for scores. |
| Open datasets (sportsdataverse, nflverse on GitHub) | Historical CFB/NFL datasets | CFB, NFL | None | GitHub limits | CANDIDATE (research only) | Bulk history, not live state. |
| Kalshi public market API (`api.elections.kalshi.com`) | Market prices (read-only) | Event markets | None for public market reads | Documented by Kalshi | CANDIDATE (research section) | Market data only; no wagering. |
| Polymarket Gamma API (`gamma-api.polymarket.com`) | Market metadata/prices | Event markets | None | Undocumented | CANDIDATE (research section) | Optional comparative market source. |
| CollegeFootballData (`api.collegefootballdata.com`) | Full CFB data incl. advanced stats | CFB | Bearer key | Free tier w/ key | KEYED (401 verified) | Documented, not integrated. |
| The Odds API | Sportsbook odds | Many | `apiKey` | Free tier w/ key | KEYED (401 verified) | Documented, not integrated. |
| SportsDataIO / Sportradar | Odds, play-by-play, official feeds | Many | Key | Commercial | KEYED (401/403 verified) | Documented, not integrated. |
| balldontlie | NBA teams/games/stats | NBA | Key | Free tier | KEYED (401 verified) | Documented, not integrated. |
| Owls Insight | Betting research API | Many | Key (exists locally) | Commercial | KEYED (403 verified) | Belongs to the Python research project, not this frontend. |
| 247Sports | Recruiting/team pages | CFB | None | — | BLOCKED (406 here) | Not recommended. |
| openligadb / football-data.org | Soccer fixtures | Soccer | None / free key | — | Not applicable | Out of scope for this site. |

---

## Integrated sources in detail

### 1. MLB Stats API — INTEGRATED, 200

Used by `lib/sports/sources/mlb.ts`.

```
GET https://statsapi.mlb.com/api/v1/schedule
      ?sportId=1&teamId=<id>&startDate=YYYY-MM-DD&endDate=YYYY-MM-DD&hydrate=broadcasts(all)
```

| Need | Field path |
| --- | --- |
| Game time | `dates[].games[].gameDate` |
| State | `dates[].games[].status.abstractGameState` (`Preview`/`Live`/`Final`), `.codedGameState` |
| Teams/scores | `dates[].games[].teams.{home,away}.team.id`, `.score` |
| Broadcasts | `dates[].games[].broadcasts[].{name,type,isNational,homeAway,availableForStreaming}` |

Observed 2026-09-17: 200, `application/json`, 44 KB for one team over a 9-day window; top-level keys
`copyright, totalItems, totalEvents, totalGames, totalGamesInProgress, dates`.

Additional endpoints verified 200 on the same date (all no-auth, official):

| Endpoint | Data | Observed |
| --- | --- | --- |
| `/api/v1/standings?leagueId=103,104&season=2026` | Division/wild-card standings | 200, 81 KB, `records[]` |
| `/api/v1/teams?sportId=1` | Team directory, ids, abbreviations | 200, 23 KB, `teams[]` |
| `/api/v1/people/<playerId>` | Player bio | 200, `people[]` |
| `/api/v1/game/<gamePk>/boxscore` | Full boxscore | 200, 169 KB |

Note: `hydrate=odds` is accepted but returned **0 of 9 games with an `odds` block** on 2026-09-17,
so it is not a dependable odds source. Rate limits are not documented publicly; treat as
fair-use, cache server-side (the app already caches 60 s).

### 2. NHL API — INTEGRATED, 200

Used by `lib/sports/sources/nhl.ts`.

```
GET https://api-web.nhle.com/v1/club-schedule-season/<ABBREV>/<YYYYYYYY>
```

| Need | Field path |
| --- | --- |
| Game time | `games[].startTimeUTC` |
| State | `games[].gameState` (`FUT`, `PRE`, `LIVE`, `CRIT`, `OFF`) |
| Teams/scores | `games[].{homeTeam,awayTeam}.{abbrev,placeName.default,commonName.default,score}` |
| Broadcasts | `games[].tvBroadcasts[].{market,network}` |

Observed 2026-09-17: 200, 171 KB, top-level keys `previousSeason, currentSeason, clubTimezone,
clubUTCOffset, games`.

Additional verified endpoints (no auth, official):

| Endpoint | Data | Observed |
| --- | --- | --- |
| `/v1/standings/now` | League standings | 200, 59 KB, `standings[]` |
| `/v1/score/now` | Today's scoreboard incl. `oddsPartners` | 200, 20 KB, `games[]` |
| `/v1/schedule/now` | Current-week schedule | 200, 83 KB, `gameWeek[]` |
| `/v1/roster/<ABBREV>/<season>` | Roster by position | 200, 11 KB, `forwards/defensemen/goalies` |
| `/v1/club-stats/<ABBREV>/<season>/2` | Club skater/goalie stats | 200 |

### 3. NBA — INTEGRATED but effectively BLOCKED

* `cdn.nba.com/static/json/liveData/scoreboard/todaysScoreboard_00.json` → **403** (`text/html`,
  443 bytes, Akamai "Access Denied"). Same for `cdn.nba.com/static/json/staticData/scheduleLeagueV2_1.json`.
* `https://www.nba.com/knicks/schedule` → 200 HTML (549 KB). The adapter parses `application/ld+json`
  `SportsEvent` blocks, which yields only the next game and no score/opponent reliability.
* `https://www.nba.com/api/schedule/2026` → 404. `https://data.nba.net/prod/v1/today.json` → TLS
  certificate failure (host effectively dead).

Consequence: the NBA teams have no dependable score/state source in this environment. ESPN web API
is the recommended replacement (see below).

### 4. NCAA scoreboard scrape — INTEGRATED but DEAD

`lib/sports/sources/ncaa.ts` fetches `www.ncaa.com/scoreboard/{basketball-men/d1,
icehockey-men/d1}` and looks for:

```
/"json":\["(https:\\\/\\\/sdataprod\.ncaa\.com[^"]+)"\]/
```

Verified 2026-09-17 with the app's own regex: it matches **none** of
`basketball-men/d1` (200, 196 KB), `icehockey-men/d1` (200, 187 KB), or `football/fbs` (200, 264 KB).
Each page now embeds exactly one `"json":[` entry pointing at a **GraphQL persisted query**
(`https://sdataprod.ncaa.com?meta=NCAA_GetConferences_web&extensions=…`) and loads scoreboard data
via the site bundle. `extractNcaaJsonEndpoint` therefore returns `null`, the adapter contributes no
candidates for any team, and `service.ts` records no error — so the failure is silent.

Scores are not present as parseable JSON in the HTML either; the game content is server-rendered
inside the page markup, so an HTML-scraping rewrite is possible but brittle.
**Recommendation: replace this source with ESPN web API rather than repairing the regex.**

### 5. MGoBlue — INTEGRATED but DEAD (reachable, parser obsolete)

Pages verified 200 on 2026-09-17:

| Page | Bytes |
| --- | --- |
| `https://mgoblue.com/sports/football/schedule` | 1,565,434 |
| `https://mgoblue.com/sports/mbball/schedule` | 1,640,216 |
| `https://mgoblue.com/sports/mens-ice-hockey/schedule` | 1,403,524 |

The site is a Nuxt/Vue app whose rendered text has almost no newlines (66 newlines in 1.5 MB;
cheerio `text()` → 54 lines, longest ~78 k chars). `htmlToLines()` splits on those newlines and
`extractMgoBlueCandidates()` requires a line that *starts* with a date, so it matches **zero**
candidates for football, basketball, or hockey. The data is present, but concatenated, e.g.:

```
…W, 13-12Sep 5(Sat) 7:30 PMGame CenterBox ScoreRecapPhotos…        (result + date + time)
…Game InfovsUTEPAnn Arbor, Mich. TV: Big Ten Network | Radio: …    (opponent + venue + TV)
```

The football page also carries a results stamp (`W,` / `13-12`), a schedule record block, and stable
DOM hooks (see `docs/research-notes/michigan-football-sources.md` for the selector recipe). Because
the same Vue components serve all three sports, a selector-based rewrite would fix all MGoBlue data
at once — but ESPN web API is faster to integrate and already carries more fields.

### 6. ESPN web API — CANDIDATE, highest value

```
GET https://site.web.api.espn.com/apis/site/v2/sports/<sportPath>/…
    baseball/mlb | basketball/nba | hockey/nhl |
    basketball/mens-college-basketball | hockey/mens-college-hockey |
    football/college-football
```

| Endpoint | Data | Observed 2026-09-17 |
| --- | --- | --- |
| `/scoreboard?dates=YYYYMMDD&limit=200` | Live/upcoming/completed games, TV, odds, venue | 200 (NBA 10 KB, CFB 406 KB, CFB 9/19 1.3 MB) |
| `/teams/<id>/schedule` | Full season schedule incl. results | 200 (CFB 212 KB, MLB 2.9 MB, NBA 50 KB, NHL 57 KB) |
| `/rankings` | AP / Coaches polls | 200 (CFB 620 KB, `rankings[].ranks[]`) |
| `/teams/<id>` | Team identity, colour, logo, `standingSummary` | 200 |
| `/teams/<id>/statistics`, `/teams/<id>/roster` | Team stats, roster | 200 (75 KB / 441 KB) |
| `/summary?event=<id>` | Boxscore, drives, leaders, broadcasts | 200 (407 KB) |
| `/news` | Headlines | 200 (NBA 20 KB) |
| `/apis/v2/sports/baseball/mlb/standings` | Standings | 200 (262 KB) |

The **same paths return 403 on `site.api.espn.com`** from this machine (442-byte Akamai page), which
is what `espnFallback.ts` currently uses. Switching the host is a one-line change that restores the
college + NBA fallback for all sports. Field paths and sample values are in the football note.

### 7. ESPN core API — CANDIDATE

```
GET https://sports.core.api.espn.com/v2/sports/football/leagues/college-football/teams/130
GET https://sports.core.api.espn.com/v2/sports/football/leagues/college-football/seasons/2026
GET https://sports.core.api.espn.com/v2/sports/football/leagues/college-football/events/<id>/competitions/<id>/odds
```

All three returned 200 (8.8 KB, 5.3 KB, 13 KB). Documents are `$ref`-linked, so it is better for
targeted lookups than for bulk board rendering. Note that
`/v2/sports/football/leagues/college-football/seasons/2026/types/2/teams/130` returned **404** — the
season-type segment is not valid on this path.

---

## ppv.st stream list — INTEGRATED (links only), 200

Added 2026-12-06 at the owner's request. `GET https://api.ppv.st/api/streams` returns
`{ streams: [{ category, streams: [{ name, uri_name, starts_at, ends_at, always_live, … }] }] }`
(times in Unix seconds). `lib/home/streams.ts` keeps game streams only (two teams in the name,
not `always_live`), builds `https://ppv.st/live/{uri_name}`, and caches for 5 minutes; any
failure means no stream chips. ppv.st is an unofficial free-stream site, not a licensed
broadcaster, and says its API is not open for general use ("Interested in using our API?
Contact us"); the site only links to it, one small read per 5 minutes.

## Additional free, no-credential sources verified reachable

### TheSportsDB (public test key `3`)

```
https://www.thesportsdb.com/api/v1/json/3/eventsnextleague.php?id=4387   (NBA)  200, 1.5 KB
                                                …id=4391 (NFL)          200, 1.8 KB
                                                …id=4424 (MLB)          200, 1.6 KB
                                                …id=4380 (NHL)          200, 1.5 KB
https://www.thesportsdb.com/api/v1/json/3/searchteams.php?t=Michigan     200, 3.1 KB
```

Fields: `events[].{strHomeTeam,strAwayTeam,dateEvent,strTime,strVenue,strTVStation}`; team search
returns `teams[].{strTeam,idTeam,strLeague}`. Limitations observed: `search_all_teams.php` returned
an empty `teams` array with key `3`; key `1` is rejected as premium-only ("Invalid Premium API key");
`lookuptable.php?l=4479` returned an empty body. Treat as a *supplementary* fixture source only —
no live scores, and coverage of college football is thin (Michigan is listed under
"NCAA Division 1", not a football league).

### Wikipedia / Wikidata (season context)

```
https://en.wikipedia.org/api/rest_v1/page/summary/2026_Michigan_Wolverines_football_team   200, 3.0 KB
https://en.wikipedia.org/api/rest_v1/page/summary/2026_NCAA_Division_I_FBS_football_season 200, 3.3 KB
https://www.wikidata.org/w/api.php?action=wbsearchentities&search=Michigan%20Wolverines%20football&language=en&format=json  200
```

Useful for derived "season context" prose and stable Q-ids; never for scores. Wikipedia content is
CC BY-SA — attribute if displayed.

### Open datasets (research/bulk only)

* `https://raw.githubusercontent.com/sportsdataverse/cfbfastR-data/main/README.md` → 200.
* `https://github.com/nflverse/nflverse-data/releases/latest` → 200 (GitHub release assets are
  free parquet/CSV downloads).

These are batch artifacts, not request-time feeds; do not put them in the dashboard request path.

### Market APIs for the future research section (read-only, no wagering)

* `https://api.elections.kalshi.com/trade-api/v2/markets?limit=5` → 200, no auth, keys
  `cursor, markets`.
* `https://gamma-api.polymarket.com/markets?limit=3` → 200, no auth.

Both hydrate the *research* section with real market context while the Python backend is absent.
They must not be used to place trades, and the UI must keep labelling any derived numbers as
synthetic until the Python service owns them.

---

## Credential-dependent sources (documented, never signed up for)

| Source | Verified response without a key | What it would add |
| --- | --- | --- |
| CollegeFootballData `api.collegefootballdata.com` | **401** (`Bearer` required) | Deep CFB stats, recruiting, advanced metrics, historical results. |
| The Odds API `api.the-odds-api.com` | **401** (`API key is not valid`) | Multi-book odds/line history for +EV comparison. |
| SportsDataIO `api.sportsdata.io` | **401** | Odds, projections, injuries, DFS salaries. |
| Sportradar `api.sportradar.us` | **403** | Official-grade play-by-play and odds. |
| balldontlie `api.balldontlie.io` | **401** | NBA stats/boxscores without scraping. |
| Owls Insight | **403** (Cloudflare) | Betting research API; keys already exist in the sibling Python project. |

Local key names already present in the user's sibling project environment (names only, values never
read or printed): `OWLS_INSIGHT_API_KEY`, `KALSHI_API_KEY_ID`, `ODDS_API_KEY`.

Do not add these to the frontend; the Python research backend owns credentialed quantitative data.

---

## Deliberate non-additions (avoid pointless duplication)

* **Two ESPN hosts.** `site.web.api.espn.com` should be the single host; keeping `site.api.espn.com`
  as a second code path only preserves a 403 in this environment.
* **TheSportsDB as a primary source.** It duplicates ESPN/MLB/NHL schedule data with fewer fields and
  no live state. Keep it only as an optional cross-check.
* **A second NBA source.** `cdn.nba.com` is blocked here and `nba.com` HTML gives one game per team;
  adding `data.nba.net` (dead TLS) or scraping more NBA pages adds fragility without new fields that
  ESPN web does not already provide.
* **NCAA GraphQL reimplementation.** Rebuilding the `sdataprod` persisted-query contract duplicates
  what ESPN web already serves for MBB, M hockey, and CFB.
* **247Sports, USCHO, football-data.org, openligadb.** 247sports returned 406 to this client; USCHO
  and the soccer feeds are out of scope for the tracked teams. Not recommended.
* **MLB `hydrate=odds`.** Accepted but empty (0/9 games) — not an odds source.

---

## Top recommendations ranked by value-for-effort

| # | Change | Effort | Value |
| --- | --- | --- | --- |
| 1 | Point the ESPN adapter at `site.web.api.espn.com` and add `football/college-football` to its sport list | ~1 line + config | Restores fallback for NBA + all three Michigan teams; unlocks CFB. |
| 2 | Add a Michigan football adapter on ESPN `/teams/130/schedule` (+ `/rankings`) | Small | Full schedule, results, venue, rank, record — the headline product gap. |
| 3 | Feed `seasonContext` from ESPN scoreboard `competitors[].records[]` and `/rankings` `ranks[]` | Small | Record, AP/Coaches rank, trend, points → richer cards. |
| 4 | Add TV/venue from ESPN scoreboard `broadcasts[].names` + `venue.fullName` | Small | Better "Watch" rows for every sport. |
| 5 | Treat `ncaa` + `mgoblue` as degraded: detect "0 candidates" and fall back to ESPN | Small | Removes silent dark sources; feed-health becomes honest. |
| 6 | Rewrite the MGoBlue parser with `.s-game-card` / `data-test-id` selectors | Medium | Independent second source + MGoBlue-specific TV/radio/promotions. |
| 7 | Add TheSportsDB next-events as a tertiary cross-check | Medium | Cheap redundancy, but shallow. |
| 8 | Wire Kalshi/Polymarket public reads into the research section fixtures seam | Medium | Real market context without the Python API. |

For Michigan football specifically, the best three sources are (1) ESPN web team schedule, (2) ESPN
web rankings, (3) ESPN web scoreboard for TV/odds/records — with MGoBlue's DOM selectors as the
preferred *second* source once the parser is rewritten.

---

## Unverified / open questions

* Whether `site.api.espn.com` and `cdn.nba.com` 403s are edge-level blocks tied to this network or
  would also affect Vercel. They are Akamai HTML denials, not auth errors, and they persisted for
  every attempted path — but this was only tested from one machine.
* NCAA `sdataprod.ncaa.com` GraphQL schema and persisted-query stability (not exercised end-to-end).
* Documented rate limits for ESPN, MLB Stats API, NHL API, MGoBlue, and Wikipedia (none publish
  numbers we could confirm).
* Whether MGoBlue serves a machine-readable schedule JSON anywhere (no API URL was found in the page
  or its bundles; only `/_nuxt/*` module paths appear).

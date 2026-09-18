# Michigan football — source and field reference

Evidence gathered **2026-09-17 ~22:40–22:55 ET** from this machine. All sample values below were
observed live on that date and are real provider payloads, not fixtures. This note is written for the
agent implementing the football adapter; it complements `docs/DATA_SOURCES.md`.

Current repository state: football is **not tracked**. `TeamKey`/`DashboardLeague` have just been
extended with `michigan-football` / `NCAAF` in the working tree, but there is no config entry, no
source adapter, and no UI consumption yet.

---

## 1. Recommended source: ESPN web API (no key, 200)

Base: `https://site.web.api.espn.com/apis/site/v2/sports/football/college-football`

The host matters. `site.api.espn.com` — the host `espnFallback.ts` uses today — returns **403** with
a 442-byte Akamai HTML page for this and every other sport from here. `site.web.api.espn.com` returns
the same JSON shapes with **200**.

Michigan's ESPN team id is **130** (`"id":"130"`, abbreviation `MICH`, colour `00274c`,
logo `https://a.espncdn.com/i/teamlogos/ncaa/500/130.png`).

### 1a. Season schedule and results

```
GET https://site.web.api.espn.com/apis/site/v2/sports/football/college-football/teams/130/schedule
→ 200 application/json, 212,402 bytes
top-level keys: timestamp, status, season, team, events, requestedSeason
```

| Need | Field path |
| --- | --- |
| Kickoff (UTC ISO) | `events[].date` |
| Game state | `events[].competitions[0].status.type.state` (`pre`/`in`/`post`), `.completed` (bool), `.description` (`Scheduled`/`Final`), `.detail`, `.shortDetail` |
| Opponent | `events[].competitions[0].competitors[]` where `team.id !== "130"` → `.team.displayName` / `.shortDisplayName` |
| Home/away | `competitors[].homeAway` (`"home"`/`"away"`) |
| Score | `competitors[].score.value` (number) and `.score.displayValue` (string) |
| Winner | `competitors[].winner` (bool) |
| Ranking | `competitors[].curatedRank.current` — **`99` means unranked** |
| Venue | `competitions[0].venue.fullName`, `.address.city` / `.state` |
| Neutral site | `competitions[0].neutralSite` |

Observed schedule (12 events, 2026 season) — truncated to the games that were already played plus the
next two:

| Date (UTC) | Matchup | State | Score | Rank | Venue |
| --- | --- | --- | --- | --- | --- |
| 2026-09-05T23:30Z | Michigan (home) vs W Michigan | `post`/completed | 13–12 W | 16 vs 99 | Michigan Stadium |
| 2026-09-12T16:00Z | Michigan (home) vs #11 Oklahoma | `post`/completed | 17–10 W | 99 vs 11 | Michigan Stadium |
| 2026-09-19T19:30Z | Michigan (home) vs UTEP | `pre` | — | 19 vs 99 | Michigan Stadium |
| 2026-09-26T19:30Z | Michigan (home) vs Iowa | `pre` | — | 19 vs 18 | Michigan Stadium |
| 2026-11-28T17:00Z | Michigan (away) at Ohio State | `pre` | — | 19 vs 6 | Ohio Stadium |

Note: the schedule payload carries **no broadcast list and no per-team record**
(`competitors[].records` is absent there, and `team.recordSummary` is `null`). Get records from the
scoreboard payload and rank/record from the rankings payload.

### 1b. Rankings (record, rank, trend)

```
GET https://site.web.api.espn.com/apis/site/v2/sports/football/college-football/rankings
→ 200 application/json, 620,455 bytes
top-level: sports, leagues, rankings, latestSeason, latestWeek, weekCounts, weeks, requestedSeason
```

`rankings[]` contains five polls; the two that matter are `name === "AP Top 25"` and
`name === "AFCA Coaches Poll"` (the others are FCS / D-II / D-III).

| Need | Field path |
| --- | --- |
| Poll | `rankings[].name`, `.season.year` |
| Rank | `rankings[].ranks[].current`, `.previous`, `.trend` |
| Team | `rankings[].ranks[].team.id|displayName|nickname|abbreviation|logos[].href` |
| Record | `rankings[].ranks[].recordSummary` |
| Points / first-place votes | `.points`, `.firstPlaceVotes` |
| Freshness | `.date`, `.lastUpdated` |

Observed 2026-09-17: **Michigan is 19th in both polls, record 2-0** — AP: `current 19`, `trend +7`,
`points 382`, `firstPlaceVotes 0`; Coaches: `current 19`, `trend +5`, `points 426`.
AP top five at the time: Texas 1, Georgia 2, Notre Dame 3, Indiana 4, Miami 5.

Since 99 is ESPN's sentinel for "unranked", the adapter must map `current >= 25` (or `=== 99`) to
`null` before storing it in `TeamSeasonContext.ranking`, or the UI will print "#99".

### 1c. Scoreboard — TV, odds, opponent records, live state

```
GET https://site.web.api.espn.com/apis/site/v2/sports/football/college-football/scoreboard?dates=YYYYMMDD&limit=200
→ 200; current week 3 = 22 events (406 KB); week dated 20260919 = 1.30 MB
top-level: leagues, season, week, events, provider
```

Same `events[].competitions[0]` shape as the schedule, plus these extras:

| Need | Field path | Observed sample |
| --- | --- | --- |
| TV | `competitions[0].broadcasts[].names[]` | `["BTN"]` for UTEP on 9/19 |
| TV (geo) | `competitions[0].geoBroadcasts[].media.shortName`, `.market.type` | `BTN`, `National` |
| Team record | `competitors[].records[]` with `.type === "total"` → `.summary` | Michigan `2-0`, UTEP `1-1` |
| Odds | `competitions[0].odds[0].{provider.name,details,overUnder,spread}` | DraftKings, `MICH -34.5`, `48.5`, `-34.5` |
| Live clock | `competitions[0].status.{displayClock,period}` | `0:00`, `0` |
| Venue | `competitions[0].venue.fullName`, `.indoor` | `Michigan Stadium`, `false` |
| Weather | `events[].weather` | present |
| Recap link | `events[].links[]` (`rel` includes `summary`) → `href` | ESPN gamecast URL |

This is the single best endpoint for the card's "watch / venue / rank / record" row, and it doubles as
the live-state source (`status.type.state === "in"` → live, `pre` → upcoming, `post` → final).

### 1d. Optional extras (all 200, no key)

| Endpoint | Observed | Use |
| --- | --- | --- |
| `/teams/130` | 18 KB; `standingSummary: "1st in Big Ten"`, `color: 00274c`, `logos[]`, `groups` | Season context line |
| `/teams/130/statistics` | 75 KB, `results` | Team stat tiles |
| `/teams/130/roster` | 441 KB, `athletes[]`, `coach[]` | Roster/coach context |
| `/summary?event=<id>` | 407 KB; `boxscore`, `drives`, `leaders`, `gameInfo`, `broadcasts` | Post-game detail |
| `/teams?limit=200` | 622 KB | Opponent id lookup |
| `sports.core.api.espn.com/.../events/<id>/competitions/<id>/odds` | 13 KB, `items[]` | Deeper odds |

Not usable: `/teams/130/record` returned `200` with an empty body (`[]`) — use `records[]` from the
scoreboard or `recordSummary` from the rankings instead. The core-API path
`/seasons/2026/types/2/teams/130` returned 404.

---

## 2. Second source: MGoBlue (reachable, current parser broken)

`https://mgoblue.com/sports/football/schedule` → 200, 1,565,434 bytes. It is a Nuxt/Vue page: the
rendered text contains **no line breaks between fields** (66 newlines in the whole document; the
app's `htmlToLines()` yields 54 lines, longest ~78 k characters), so the existing
`extractMgoBlueCandidates()` date-anchored line parser matches **nothing** for football, basketball
or hockey.

What the text actually looks like (excerpt, fields concatenated):

```
…W, 13-12Sep 5(Sat) 7:30 PMGame CenterBox ScoreRecapPhotosPDF Boxscore…
…Game InfovsUTEPAnn Arbor, Mich. TV: Big Ten Network | Radio: Learfield Michigan Sports Network…
MichiganvsUTEPSaturday, September 19Ann Arbor, Mich.3:30 PM0Days0Hours0Minutes0Seconds Add To Cal…
```

Stable DOM hooks (verified counts on the football page) — a selector-based rewrite is straightforward:

| Selector | Count | Content |
| --- | --- | --- |
| `.s-game-card` / `[data-test-id="s-game-card-standard__root"]` | 13 | One card per game |
| `[data-test-id="s-game-card-standard__header-game-date"]` | 11 | `Sep 5(Sat)` (date + weekday span) |
| `[data-test-id="s-game-card-standard__header-game-time"]` | 13 | `Sep 5(Sat) 7:30 PM` (date repeated + time) |
| `[data-test-id="s-game-card-standard__header-tv-and-radio"]` | 12 | `TV: NBC \| Radio: …` |
| `[data-test-id="s-game-card-standard__header-team-opponent-link"]` | 13 | Opponent name/link |
| `[data-test-id="s-game-card-standard__header-game-team-score"]` | 2 | Completed-game score text |
| `[data-test-id="s-game-card-facility-and-location__standard-facility-title"]` / `…standard-location-details` | 13 | Venue / city |
| `.s-stamp__root` | 13 | `W`/`L` result stamp |
| `[data-test-id="schedule-record__overall-win-value"]` / `-loss-value`, `…conference-…`, `…home-…`, `…away-…` | 1 each | Season record block (overall, conference, home, away) |
| `[data-test-id="s-next-event-countdown__…"]` | 1 set | Next-event countdown (teams, date, time, location) |

No machine-readable schedule endpoint was found in the page or its bundles — only `/_nuxt/*` module
paths and no `api.`/`graphql` URLs. Scraping the DOM is the only MGoBlue option.

---

## 3. Other sources checked for football

| Source | Result | Verdict |
| --- | --- | --- |
| `ncaa.com/scoreboard/football/fbs` | 200 (264 KB) but the app's embedded-JSON regex does not match (GraphQL persisted query only) | Not usable without a rewrite; ESPN is better. |
| `api.collegefootballdata.com/games?year=2026&team=Michigan` | 401, `Bearer` key required | Document only (free key, no signup performed). |
| `247sports.com/college/michigan/Season/2026-Football/Schedule` | 406 | Blocked; not recommended. |
| Wikipedia `2026_Michigan_Wolverines_football_team` | 200 (3.0 KB summary) | Season-context prose only. |
| TheSportsDB `searchteams.php?t=Michigan` | 200, team id `136915`, league "NCAA Division 1" | No schedule/results for CFB on the free tier. |
| Open datasets (`sportsdataverse`, `nflverse`) | 200 | Bulk history, not request-time state. |

---

## 4. Integration sketch for the implementing agent

1. Add a `michigan-football` entry to `config/tracked-teams.ts` (`league: "NCAAF"`, `espnTeamId: "130"`,
   `espnSportPath: "football/college-football"`, logo `https://a.espncdn.com/i/teamlogos/ncaa/500/130.png`,
   brand colours `#00274c` / `#ffcb05`).
2. Extend the ESPN adapter's sport list with `football/college-football` and **change the host to
   `site.web.api.espn.com`** — that also revives the existing NBA/college fallback.
3. Prefer `/teams/<id>/schedule` over scanning eight scoreboard days: it returns the whole season in
   one 212 KB call, which also supplies completed games for `SeasonResult`.
4. Map into the new types already in the working tree:
   * `TeamSeasonContext.record` ← `competitors[].records[type=total].summary` (scoreboard) or
     `recordSummary` (rankings)
   * `.ranking` ← AP `ranks[].current` (null when ≥ 25/99), `.rankingSource` ← poll name
   * `.conference` ← `/teams/130` `groups` or a static "Big Ten"
   * `.lastResult` / `.recentResults` ← completed `events[]` (opponent, homeAway, teamScore,
     opponentScore, outcome from `winner`, `date`)
5. Keep every field optional — a missing poll or an unreachable provider must degrade to "no context",
   not to an error state.
6. If a second source is wanted for resilience, parse MGoBlue with the selectors in §2 rather than
   repairing `htmlToLines()`.

### Unverified

* Whether Vercel's runtime is also blocked from `site.api.espn.com` (only this machine was tested).
* ESPN's tolerance for per-request polling volume — the app's 60 s cache plus one request per team
  per refresh is a modest pattern, but no published limit could be confirmed.
* Whether ESPN's `curatedRank` semantics stay at `99` for unranked teams across sports (only CFB was
  sampled).

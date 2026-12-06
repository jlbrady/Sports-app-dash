"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { useResearchRefresh } from "@/components/research/research-auto-refresh";
import { cents, cleanTeam, clock, dayLabel, pct, tone, until, usd, venueName } from "@/lib/home/format";
import { zoneLabel } from "@/lib/time-zone";
import { useTimeZone } from "@/components/time-zone";
import { StreamPlayer } from "./stream-overlay";
import { buildGames, expected, leagueColor, nickname, phaseOf, riding, scoreOf, type Game, type Phase } from "@/lib/home/games";
import type { HomeSnapshot } from "@/lib/home/snapshot";

import s from "./home.module.css";
import { Footer, MoneyStrip } from "./money-strip";
import { Logo, MyTeams, WhereToWatch } from "./teams";
import u from "./up-next.module.css";
import { useNow } from "./use-now";
import { WatchChips } from "./watch-chips";

const SHADES = [
  { id: "blue", label: "Blue", swatch: ["#edf1f7", "#1d4ed8"] },
  { id: "navy", label: "Navy", swatch: ["#0c1a33", "#7cb2ff"] }
] as const;
type Shade = (typeof SHADES)[number]["id"];
const SHADE_KEY = "ssd-home-shade";

type Show = "everything" | "mine" | "money" | "edges";
const SHOW: [Show, string][] = [
  ["everything", "Everything"],
  ["mine", "★ My teams"],
  ["money", "Money on it"],
  ["edges", "Has an edge"]
];

const matches = (g: Game, show: Show) =>
  show === "everything" ||
  (show === "mine" && g.favourites.length > 0) ||
  (show === "money" && g.positions.length > 0) ||
  (show === "edges" && g.edges.length > 0);

/**
 * The home page: one list, by day, of every game that matters — favourite teams, open bets
 * and the model's edges — with where to watch each. Read-only.
 */
export function UpNext({ snapshot }: { snapshot: HomeSnapshot }) {
  const now = useNow(snapshot.generatedAt, 1_000);
  const zone = useTimeZone();
  useResearchRefresh();
  const [show, setShow] = useState<Show>("everything");
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [shade, setShade] = useState<Shade>("blue");
  const games = useMemo(() => buildGames(snapshot), [snapshot]);

  // ?theme=navy, else this device's last choice.
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("theme") ?? window.localStorage.getItem(SHADE_KEY);
    if (SHADES.some((x) => x.id === wanted)) setShade(wanted as Shade);
  }, []);
  const pickShade = (id: Shade) => {
    setShade(id);
    window.localStorage.setItem(SHADE_KEY, id);
  };

  const phases = new Map(games.map((g) => [g.key, phaseOf(g, now)]));
  const phase = (g: Game) => phases.get(g.key) ?? "upcoming";
  // A game that's over, with nothing riding on it, has nothing left to show.
  const current = games.filter((g) => phase(g) !== "awaiting" || g.positions.length > 0);
  const shown = current.filter((g) => matches(g, show));

  const sections: { id: string; title: string; games: Game[] }[] = [];
  const inPlay = shown.filter((g) => phase(g) === "live" || phase(g) === "started");
  // Always there, so it never looks like it disappeared: empty, it says when play resumes.
  sections.push({ id: "live", title: "LIVE NOW", games: inPlay });
  for (const g of shown.filter((x) => phase(x) === "upcoming")) {
    const title = dayHeading(g.startsAt, now, zone);
    const last = sections.at(-1);
    if (last && last.title === title) last.games.push(g);
    else sections.push({ id: title, title, games: [g] });
  }
  const awaiting = shown.filter((g) => phase(g) === "awaiting");
  if (awaiting.length) sections.push({ id: "awaiting", title: "AWAITING RESULT", games: awaiting });

  const ticker = current.filter((g) => phase(g) === "live" || phase(g) === "started");

  return (
    <StreamPlayer>
    <div className={`${s.page} ${s[`theme_${shade}`]}`}>
      <MoneyStrip now={now} snapshot={snapshot} />

      {ticker.length ? (
        <div className={u.ticker} aria-label="Live scores">
          <span className={u.tickerLabel}>
            <i className={s.liveLamp} /> LIVE
          </span>
          {ticker.map((g) => {
            const score = scoreOf(g);
            const real = riding(g, true);
            return (
              <button className={u.tick} key={g.key} onClick={() => setOpenKey(g.key)} type="button">
                <b>{nickname(g.away, g.league)}</b>
                {score ? <em>{score.away}</em> : null}
                <span>@</span>
                <b>{nickname(g.home, g.league)}</b>
                {score ? <em>{score.home}</em> : null}
                <small>{statusText(g, phase(g))}</small>
                {real ? <i className={u.tickMoney}>{usd(real, { cents: false })}</i> : null}
              </button>
            );
          })}
        </div>
      ) : null}

      {snapshot.source === "sample" ? (
        <div className={s.notice}>
          <p>SAMPLE DATA · LOCAL DEVELOPMENT ONLY · NOT REAL</p>
        </div>
      ) : null}
      {snapshot.problems.length ? (
        <div className={`${s.notice} ${s.problem}`} role="status">
          {snapshot.problems.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      ) : null}

      <div className={u.layout}>
        <main className={u.main} id="main-content">
          <nav className={s.filters} aria-label="Show">
            {SHOW.map(([id, label]) => (
              <button aria-pressed={show === id} key={id} onClick={() => setShow(id)} type="button">
                {label.toUpperCase()} <span>{current.filter((g) => matches(g, id)).length}</span>
              </button>
            ))}
            <span className={u.shades} role="radiogroup" aria-label="Colour">
              {SHADES.map((x) => (
                <button aria-checked={shade === x.id} key={x.id} onClick={() => pickShade(x.id)} role="radio" title={`${x.label} colours`} type="button">
                  <i style={{ background: `linear-gradient(135deg, ${x.swatch[0]} 50%, ${x.swatch[1]} 50%)` }} />
                  {x.label}
                </button>
              ))}
            </span>
          </nav>

          {sections.map((section) => (
            <section className={u.section} key={section.id}>
              <h2 className={s.blockTitle}>
                {section.id === "live" ? <i className={s.liveLamp} /> : null}
                {section.title} <span>{section.games.length}</span>
              </h2>
              <div className={s.board}>
                {section.games.length === 0 ? <div className={u.quiet}>{nextUp(shown, now, zone)}</div> : null}
                {section.games.map((g) => (
                  <Row
                    game={g}
                    key={g.key}
                    now={now}
                    onToggle={() => setOpenKey(openKey === g.key ? null : g.key)}
                    open={openKey === g.key}
                    phase={phase(g)}
                  />
                ))}
              </div>
            </section>
          ))}
        </main>

        <aside className={u.side} aria-label="My teams">
          <MyTeams now={now} teams={snapshot.teams} />
          <WhereToWatch now={now} teams={snapshot.teams} />
        </aside>
      </div>

      <Footer snapshot={snapshot} />
    </div>
    </StreamPlayer>
  );
}

/** "Nothing live right now · next: 1:00 PM, 12 games". */
function nextUp(games: Game[], now: number, zone: string) {
  const upcoming = games.filter((g) => g.startsAt && new Date(g.startsAt).getTime() > now);
  if (!upcoming.length) return "Nothing live right now.";
  const first = upcoming.reduce((a, b) => (a.startsAt! < b.startsAt! ? a : b)).startsAt!;
  const together = upcoming.filter((g) => g.startsAt === first).length;
  const day = dayLabel(first, now, zone);
  return `Nothing live right now · next: ${day === "Today" ? "" : `${day} `}${clock(first, zone)}${together > 1 ? `, ${together} games` : ""} (in ${until(first, now)})`;
}

function statusText(game: Game, phase: Phase) {
  if (phase === "live") return game.score?.detail ?? game.favourites.find((t) => t.state === "live")?.statusText ?? "LIVE";
  if (phase === "awaiting") return "AWAITING RESULT";
  return "STARTED";
}

function Row({ game, now, phase, open, onToggle }: { game: Game; now: number; phase: Phase; open: boolean; onToggle: () => void }) {
  const zone = useTimeZone();
  const score = scoreOf(game);
  const realMoney = riding(game, true);
  const paperMoney = riding(game, false);
  const exp = expected(game);
  const best = game.edges[0] ?? null;
  const venues = [...new Set(game.positions.filter((p) => p.real).map((p) => p.venue))];
  const fav = game.favourites[0] ?? null;
  const inPlay = phase === "live" || phase === "started";

  return (
    <>
      <div
        aria-expanded={open}
        className={`${u.row} ${inPlay ? s.isLive : ""} ${realMoney ? s.hasMoney : ""}`}
        onClick={onToggle}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return;
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onToggle();
          }
        }}
        role="button"
        style={{ ["--lg" as string]: leagueColor(game.league), ["--tc" as string]: fav?.color ?? leagueColor(game.league) }}
        tabIndex={0}
      >
        <span className={s.status}>
          {inPlay ? (
            <>
              <b className={s.liveText}>{statusText(game, phase)}</b>
              {phase === "started" && game.startsAt ? <small>{until(game.startsAt, now)} ago</small> : null}
            </>
          ) : phase === "awaiting" ? (
            <>
              <b className={s.dim}>{game.score?.state === "post" ? (game.score.detail ?? "FINAL").toUpperCase() : "ENDED"}</b>
              {game.positions.length ? <small>result pending</small> : null}
            </>
          ) : (
            <>
              {game.startsAt ? clock(game.startsAt, zone) : "TBA"}
              {game.startsAt ? <small>in {until(game.startsAt, now)}</small> : null}
            </>
          )}
        </span>
        <span className={u.badge}>
          {game.favourites.length ? (
            <span className={s.logos}>
              {game.favourites.map((t) => (
                <Logo key={t.teamKey} team={t} />
              ))}
            </span>
          ) : (
            <span className={u.league}>{game.league}</span>
          )}
        </span>
        <span className={u.match}>
          <b>
            <span className={score && score.away > score.home ? u.ahead : undefined}>{cleanTeam(game.away)}</span>
            {score ? <em className={s.led}>{score.away}</em> : null}
            <i> at </i>
            <span className={score && score.home > score.away ? u.ahead : undefined}>{cleanTeam(game.home)}</span>
            {score ? <em className={s.led}>{score.home}</em> : null}
          </b>
          <small>
            {game.league}
            {fav?.ranking ? ` · ${fav.ranking}` : ""}
            {fav?.record ? ` · ${fav.shortName} ${fav.record}` : ""}
          </small>
        </span>
        <span className={u.watch}>
          <WatchChips compact showGame={false} stream={game.stream} team={fav} />
        </span>
        <span className={u.money}>
          {realMoney ? (
            <b className={s.betChip} title="Real money on this game">
              {venues.map((v) => (
                <i className={`${u.vdot} ${s[`v_${v}`]}`} key={v} title={venueName(v)} />
              ))}
              {usd(realMoney, { cents: false })}
            </b>
          ) : null}
          {paperMoney ? (
            <b className={s.paperChip} title="Paper trades on this game">
              paper {usd(paperMoney, { cents: false })}
            </b>
          ) : null}
          {game.positions.length ? <small className={s[tone(exp)]}>model {usd(exp, { signed: true })}</small> : null}
        </span>
        <span
          className={u.edge}
          title={best ? `Best edge: ${best.selection} on ${venueName(best.book)}. The model expects ${pct(best.ev)} profit per $1 staked at the current price.` : undefined}
        >
          {best ? (
            <>
              <small>{best.selection}</small>
              <b className={s.evChip}>{pct(best.ev)}</b>
            </>
          ) : null}
        </span>
      </div>
      {open ? (
        <div className={s.detail} style={{ ["--lg" as string]: leagueColor(game.league) }}>
          <h3>
            {cleanTeam(game.away)} at {cleanTeam(game.home)}
          </h3>
          <p className={s.dim}>
            {game.league}
            {game.startsAt ? ` · ${dayLabel(game.startsAt, now, zone)} ${clock(game.startsAt, zone)} ${zoneLabel(zone, new Date(game.startsAt))}` : ""}
          </p>
          {fav || game.stream ? (
            <div className={s.detailWatch}>
              <WatchChips stream={game.stream} team={fav} />
            </div>
          ) : null}
          <div className={s.detailCols}>
            <div>
              <h4>ON IT</h4>
              {game.positions.length === 0 ? <p className={s.dim}>Nothing riding on this game.</p> : null}
              {game.positions.map((p) => (
                <div className={s.line} key={p.id}>
                  <i className={s[`v_${p.venue}`]} />
                  <span>
                    {p.bet}
                    <small>{p.real ? "REAL" : "PAPER"}</small>
                  </span>
                  <span className={s.dim}>{venueName(p.venue)}</span>
                  <b>
                    {usd(p.cost)} @ {cents(p.price, 0)}
                  </b>
                  <b className={s[tone(p.expectedPnl)]}>{usd(p.expectedPnl, { signed: true })}</b>
                </div>
              ))}
              {game.positions.length ? (
                <Link className={s.more} href={game.positions.some((p) => p.real) ? "/live" : "/research/trades"}>
                  All open bets →
                </Link>
              ) : null}
            </div>
            <div>
              <h4>EDGES</h4>
              {game.edges.length === 0 ? <p className={s.dim}>No edge right now.</p> : null}
              {game.edges.map((e) => (
                <div className={s.line} key={e.id}>
                  <i className={s[`v_${e.book}`]} />
                  <span>{e.selection}</span>
                  <span className={s.dim}>{e.market}</span>
                  <b>
                    {cents(e.price, 0)} → {cents(e.fair)}
                  </b>
                  <b className={s.pos}>{pct(e.ev)}</b>
                </div>
              ))}
              {game.edges.length ? (
                <Link className={s.more} href="/research">
                  All edges →
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

function dayHeading(iso: string | null, now: number, zone: string) {
  if (!iso) return "DATE TBA";
  const label = dayLabel(iso, now, zone);
  const date = new Date(iso).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: zone });
  return (label === "Today" || label === "Tomorrow" ? `${label} · ${date}` : date).toUpperCase();
}

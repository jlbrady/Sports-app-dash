import { cleanTeam, clock, dayLabel, sameMatch } from "@/lib/home/format";
import type { HomeTeam } from "@/lib/home/snapshot";
import { useTimeZone } from "@/components/time-zone";

import s from "./home.module.css";
import u from "./up-next.module.css";

const isActive = (t: HomeTeam) => t.state === "live" || t.state === "upcoming";
const sides = (t: HomeTeam): [string, string] => [cleanTeam(t.team), t.opponent ?? ""];

/** Favourite teams' live and upcoming games, once per game, in start order. */
function fixtures(teams: HomeTeam[]): HomeTeam[] {
  const out: HomeTeam[] = [];
  for (const t of teams.filter((x) => isActive(x) && x.opponent).sort(byStart)) {
    if (!out.some((o) => sameMatch(sides(o), sides(t)))) out.push(t);
  }
  return out;
}

function byStart(a: HomeTeam, b: HomeTeam) {
  return (a.startTime ?? "~").localeCompare(b.startTime ?? "~");
}

export function matchup(t: HomeTeam) {
  const team = t.shortName.length < cleanTeam(t.team).length ? t.shortName : cleanTeam(t.team);
  if (!t.opponent) return team;
  return t.homeAway === "away" ? `${team} at ${t.opponent}` : t.homeAway === "neutral" ? `${team} v ${t.opponent}` : `${team} vs ${t.opponent}`;
}

export function Logo({ team }: { team: HomeTeam }) {
  // Plain <img>: the logos come from the leagues' own CDNs, as on the old board.
  return team.logoUrl ? (
    <img alt="" className={s.logo} src={team.logoUrl} />
  ) : (
    <span className={s.logo}>{team.shortName.slice(0, 1)}</span>
  );
}

/** Each favourite with its record, last five and live or next game. */
export function MyTeams({ teams, now }: { teams: HomeTeam[]; now: number }) {
  const zone = useTimeZone();
  return (
    <section className={s.block} aria-labelledby="my-teams">
      <h2 className={s.blockTitle} id="my-teams">
        MY TEAMS
      </h2>
      <div className={s.board}>
        {teams.length === 0 ? <div className={s.empty}>TEAMS UNAVAILABLE</div> : null}
        {teams.map((t) => (
          <div className={u.miniRow} key={t.teamKey} style={{ ["--tc" as string]: t.color }}>
            <Logo team={t} />
            <span className={u.miniName}>
              <b>{t.shortName}</b>
              <small>{nextLine(t, now, zone)}</small>
            </span>
            <span className={u.miniForm} aria-label={t.form.length ? `Last ${t.form.length}: ${t.form.join(" ")}` : undefined}>
              {t.form.map((r, i) => (
                <i className={s[`f_${r}`]} key={i} />
              ))}
            </span>
            <span className={`${s.led} ${u.miniRec}`}>{t.record ?? "—"}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function nextLine(t: HomeTeam, now: number, zone: string) {
  const vs = `${t.homeAway === "away" ? "at" : "vs"} ${t.opponent}`;
  if (t.state === "live") return `LIVE ${t.score ? `${t.score.team}–${t.score.opponent}` : ""} ${vs}`;
  if (t.state === "upcoming") return `${dayLabel(t.startTime, now, zone)} ${clock(t.startTime, zone)} ${vs}`;
  if (t.state === "source-error") return "Schedule unavailable";
  return t.ranking || t.standing ? [t.ranking, t.standing].filter(Boolean).join(" · ") : "No games this week";
}

/** Channels the favourites are on in the next seven days, each with its streaming app. */
export function WhereToWatch({ teams, now }: { teams: HomeTeam[]; now: number }) {
  const zone = useTimeZone();
  const week = fixtures(teams).filter((t) => !t.startTime || new Date(t.startTime).getTime() - now < 7 * 86_400_000);
  const channels = new Map<string, { app: string | null; url: string | null; games: string[] }>();
  for (const t of week) {
    for (const c of t.channels) {
      const entry = channels.get(c.name) ?? { app: c.app, url: c.url, games: [] };
      entry.games.push(
        `${matchup(t)} · ${t.state === "live" ? "live now" : `${dayLabel(t.startTime, now, zone)} ${clock(t.startTime, zone)}`}${c.inferred ? " (usual channel)" : ""}`
      );
      channels.set(c.name, entry);
    }
  }
  return (
    <section className={s.block} aria-labelledby="where-to-watch">
      <h2 className={s.blockTitle} id="where-to-watch">
        WHERE TO WATCH <span>THIS WEEK</span>
      </h2>
      <div className={s.board}>
        {channels.size === 0 ? <div className={s.empty}>NO CHANNELS LISTED YET</div> : null}
        {[...channels.entries()].map(([name, c]) => (
          <div className={s.watchRow} key={name}>
            <span className={`${s.led} ${s.watchName}`}>{name}</span>
            <span className={s.watchGames}>
              {c.games.map((g) => (
                <span key={g}>{g}</span>
              ))}
            </span>
            {c.url ? (
              <a className={s.watchLink} href={c.url} rel="noopener noreferrer" target="_blank" title={`Opens ${c.app}`}>
                ▶ WATCH ON {c.app?.toUpperCase()} ↗
              </a>
            ) : (
              <span className={s.dim}>No streaming app known</span>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

"use client";

import type { HomeTeam } from "@/lib/home/snapshot";
import type { GameStream } from "@/lib/home/streams";

import { usePlayStream } from "./stream-overlay";
import w from "./watch-chips.module.css";

/**
 * Where to watch a game, as chips that open it. Each listed channel links to the app or site
 * that streams it (lib/sports/watch-links.ts; on a phone those links usually open the
 * installed app). A channel with no known streaming home stays a plain label — never a guessed
 * link. A channel the feed didn't list but the team usually plays on is marked "usual".
 * With no channel listed, the league's out-of-market package is offered instead; the game's
 * ppv.st stream and its gamecast are added when known.
 */
export function WatchChips({
  team,
  stream,
  compact = false,
  showGame = true
}: {
  team?: Pick<HomeTeam, "channels" | "fallback" | "url"> | null;
  stream?: GameStream | null;
  compact?: boolean;
  showGame?: boolean;
}) {
  const channels = team?.channels ?? [];
  const stop = (event: React.SyntheticEvent) => event.stopPropagation();
  const gameUrl = showGame ? (team?.url ?? null) : null;
  const play = usePlayStream();
  const embedUrl = play ? (stream?.embedUrl ?? null) : null;

  if (!channels.length && !team?.fallback && !gameUrl && !stream) {
    return team ? <span className={w.none}>Channel TBA</span> : null;
  }

  return (
    <span className={`${w.chips} ${compact ? w.compact : ""}`}>
      {channels.map((c) =>
        c.url ? (
          <a
            className={`${w.chip} ${c.inferred ? w.usual : ""}`}
            href={c.url}
            key={c.name}
            onClick={stop}
            onKeyDown={stop}
            rel="noopener noreferrer"
            target="_blank"
            title={`${c.inferred ? `Usually on ${c.name} (not listed for this game). ` : ""}Watch ${c.name} on ${c.app}`}
          >
            <i aria-hidden>▶</i>
            <b>{c.name}</b>
            {c.inferred ? <small>usual</small> : null}
            {compact ? null : <em>{c.app}</em>}
          </a>
        ) : (
          <span
            className={`${w.chip} ${w.off}`}
            key={c.name}
            title={c.inferred ? `Usually on ${c.name}; no streaming app known` : "No streaming app known for this channel"}
          >
            <b>{c.name}</b>
            {c.inferred ? <small>usual</small> : null}
          </span>
        )
      )}
      {team?.fallback ? (
        <a
          className={`${w.chip} ${w.pkg}`}
          href={team.fallback.url}
          onClick={stop}
          onKeyDown={stop}
          rel="noopener noreferrer"
          target="_blank"
          title={`No channel listed — out-of-market games stream on ${team.fallback.app}`}
        >
          <i aria-hidden>▶</i>
          <b>{team.fallback.app}</b>
        </a>
      ) : null}
      {stream ? (
        <a
          className={`${w.chip} ${w.ppv}`}
          href={stream.url}
          onClick={(event) => {
            stop(event);
            // Plain click plays here; Ctrl/Cmd/Shift/middle click still opens a new tab.
            if (!embedUrl || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            play?.({ ...stream, embedUrl });
          }}
          onKeyDown={stop}
          referrerPolicy="no-referrer"
          rel="noopener noreferrer"
          target="_blank"
          title={`${stream.title} on ppv.st (unofficial stream site)${embedUrl ? ". Click to watch here; Ctrl-click for a new tab" : ""}`}
        >
          <i aria-hidden>▶</i>
          <b>ppv.st</b>
        </a>
      ) : null}
      {gameUrl ? (
        <a className={`${w.chip} ${w.game}`} href={gameUrl} onClick={stop} onKeyDown={stop} rel="noopener noreferrer" target="_blank" title="Game page: live stats and play-by-play">
          <b>Gamecast</b>
          <i aria-hidden>↗</i>
        </a>
      ) : null}
    </span>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";

import { useResearchRefresh } from "@/components/research/research-auto-refresh";
import { useTimeZone } from "@/components/time-zone";
import { EVIDENCE_GAMES, type StrategyBoard as Board, type StrategyView, type Tier } from "@/lib/research/strategies";

import s from "@/components/home/home.module.css";
import l from "./lab.module.css";

type Show = "all" | Tier;
const SHOW: [Show, string][] = [
  ["all", "ALL"],
  ["live", "LIVE"],
  ["paper", "PAPER"],
  ["test", "TESTING"],
  ["retired", "RETIRED"]
];

function usd(value: number) {
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}$${Math.abs(value).toFixed(2)}`;
}

/**
 * Every strategy at a glance, grouped by what it is for: the one real money copies, the paper
 * ones, the research tests and the retired. Click a row for its rule, the question it answers
 * and where its bets are. Read-only.
 */
export function StrategyBoard({ board }: { board: Board }) {
  useResearchRefresh();
  const zone = useTimeZone();
  const [show, setShow] = useState<Show>("all");
  const [open, setOpen] = useState<string | null>(null);
  const live = board.live;
  const sections = board.sections.filter((x) => show === "all" || x.tier === show);
  const count = (tier: Show) =>
    board.sections.filter((x) => tier === "all" || x.tier === tier).reduce((n, x) => n + x.strategies.length, 0);

  return (
    <div className={l.boardWrap}>
      <div className={s.cells} aria-label="Summary">
        <Cell
          href="/live"
          hot={live?.armed}
          label="REAL MONEY"
          title="Real money on or off — change it with the Paper/Live switch"
          value={live === null ? "UNKNOWN" : live.armed ? "ON" : "OFF"}
        />
        <Cell href="/live" label="REAL RESULT" t={live ? tone(live.netPnl) : "dim"} title="Real-money result, all settled bets" value={live ? usd(live.netPnl) : "—"} />
        <Cell href="/live" label="REAL TODAY" t={live ? tone(live.todayPnl) : "dim"} title="Real-money result today" value={live ? usd(live.todayPnl) : "—"} />
        <Cell href="/live" label="REAL OPEN" title="Open real-money bets" value={live ? String(live.openPositions) : "—"} />
        <Cell href="/research" label="TESTING" title="Research strategies running on paper" value={String(board.testing)} />
        <Cell
          href="/research/performance?book=all"
          label="NEAREST THE BAR"
          title={`The test strategy furthest above zero in standard errors; the bar is ${EVIDENCE_GAMES} games and 2 SE`}
          value={board.leader ? board.leader.name.toUpperCase() : "—"}
          sub={board.leader?.label}
        />
      </div>

      <nav aria-label="Show" className={s.filters} style={{ padding: "14px 0 0" }}>
        {SHOW.map(([id, label]) => (
          <button aria-pressed={show === id} key={id} onClick={() => setShow(id)} type="button">
            {label} <span>{count(id)}</span>
          </button>
        ))}
      </nav>

      {sections.map((section) => (
        <section className={l.section} key={section.tier}>
          <h2 className={`${s.blockTitle} ${l.head2}`} style={{ margin: "0 0 8px" }}>
            {section.tier === "live" && live?.armed ? <i className={s.liveLamp} /> : null}
            {section.title} <span>{section.strategies.length}</span>
          </h2>
          <p className={l.note}>{section.note}</p>
          <div className={s.board} style={{ margin: 0 }}>
            {section.strategies.map((strategy) => (
              <Row key={strategy.id} onToggle={() => setOpen(open === strategy.id ? null : strategy.id)} open={open === strategy.id} strategy={strategy} />
            ))}
          </div>
        </section>
      ))}

      <p className={l.foot}>
        Closing-line value (CLV): Pinnacle&apos;s no-vig price at the start minus the price paid and fee, per
        contract, averaged by game. It is the evidence; won/lost results are noise until hundreds of bets.
        Backfill: the strategy replayed over every saved scan since Dec 1.{" "}
        {board.replayCheck ?? ""}
        {board.replayAt ? ` Updated ${new Date(board.replayAt).toLocaleString("en-US", { timeZone: zone, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}.` : ""}
      </p>
    </div>
  );
}

function tone(value: number) {
  return value > 0 ? "pos" : value < 0 ? "neg" : undefined;
}

function Cell({ label, value, sub, t, hot, href, title }: { label: string; value: string; sub?: string; t?: string; hot?: boolean; href: string; title: string }) {
  return (
    <Link className={`${s.cell} ${hot ? s.cellHot : ""}`} href={href} title={title}>
      <span>{label}</span>
      <b className={t ? s[t] : undefined}>{value}</b>
      {sub ? <span>{sub}</span> : null}
    </Link>
  );
}

function Row({ strategy: x, open, onToggle }: { strategy: StrategyView; open: boolean; onToggle: () => void }) {
  const e = x.evidence;
  return (
    <>
      <button aria-expanded={open} className={`${l.row} ${l[`stripe_${x.tier}`]}`} onClick={onToggle} type="button">
        <span className={l.name}>
          <b>{x.name}</b>
          <span>{x.rule}</span>
        </span>
        <span className={`${l.status} ${x.statusTone === "plain" ? "" : l[`status_${x.statusTone}`]}`}>{x.status}</span>
        <span className={l.metric}>
          <small>BETS</small>
          <b>{x.bets ?? "—"}</b>
          <em>{x.awaiting ? `${x.awaiting} awaiting the start` : x.own ? `${x.own.games} games closed` : "none closed"}</em>
        </span>
        <span className={l.metric}>
          <small>CLV · OWN BETS</small>
          <b className={x.own ? s[x.own.tone] : s.dim}>{x.own ? x.own.label : "—"}</b>
          <em>{x.own ? `${x.own.games} games` : x.paperPnl ? `P&L ${x.paperPnl.label}` : "no closed games"}</em>
        </span>
        <span className={l.metric}>
          <small>CLV · BACKFILL</small>
          <b className={x.backfill ? s[x.backfill.tone] : s.dim}>{x.backfill ? x.backfill.label : "—"}</b>
          <em>{x.backfill ? `${x.backfill.games} games replayed` : "not replayed"}</em>
        </span>
        <span className={l.metric}>
          <small>EVIDENCE · {e.basis === "none" ? "—" : e.basis.toUpperCase()}</small>
          <span className={`${l.meter} ${l[`meter_${e.tone}`] ?? ""}`} title={`${e.games} of ${EVIDENCE_GAMES} games`}>
            <i style={{ width: `${Math.round(e.progress * 100)}%` }} />
          </span>
          <span className={`${l.verdict} ${s[e.tone]}`}>{e.verdict}</span>
        </span>
      </button>
      {open ? (
        <div className={l.detail}>
          <div>
            <p>
              <b>Rule.</b> {x.rule}
            </p>
            <p>
              <b>Question.</b> {x.question}
            </p>
            {x.backfill?.note ? (
              <p className={s.dim}>
                Backfill {x.backfill.note}: those are mostly lines that moved against the bet, so the figure above is
                slightly flattering.
              </p>
            ) : null}
            <div className={l.links}>
              <Link href="/research/trades?book=all">Paper trades</Link>
              <Link href="/research/performance?book=all">Closing-line detail</Link>
              {x.tier === "live" ? <Link href="/live">Real money</Link> : null}
            </div>
          </div>
          <dl>
            <dt>STRATEGY ID</dt>
            <dd>{x.id}</dd>
            {x.paperPnl ? (
              <>
                <dt>PAPER RESULT (SETTLED)</dt>
                <dd className={s[x.paperPnl.tone]}>
                  {x.paperPnl.label} · {x.paperPnl.record}
                </dd>
              </>
            ) : null}
            <dt>JUDGED ON</dt>
            <dd>
              {e.basis === "none"
                ? "Nothing closed yet"
                : `${e.basis === "own bets" ? "Its own bets" : "The backfill (its own bets have under 30 closed games)"} · ${e.games} games${e.z === null ? "" : ` · ${e.z.toFixed(1)} standard errors from zero`}`}
            </dd>
          </dl>
        </div>
      ) : null}
    </>
  );
}

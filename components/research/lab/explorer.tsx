"use client";

import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";

import { useTimeZone } from "@/components/time-zone";
import {
  DIMENSIONS,
  SPORTS,
  allFilters,
  cents,
  filtersFromQuery,
  filtersToQuery,
  grid,
  parseBets,
  labelOf,
  passes,
  sportOf,
  standing,
  strategyRows,
  usd,
  valuesOf,
  type Basis,
  type Bet,
  type Dimension,
  type Figure,
  type Filters,
  type Source,
  type Standing
} from "@/lib/research/explorer";
import { EARLY_GAMES, EVIDENCE_GAMES, EVIDENCE_SE } from "@/lib/research/strategies";
import type { ResearchExplorerDto } from "@/lib/research/types";

import s from "@/components/home/home.module.css";
import x from "./explorer.module.css";

const STANDING: Record<Standing, { label: string; tone: string }> = {
  early: { label: "Too few games", tone: "dim" },
  losing: { label: "Losing to the close", tone: "neg" },
  none: { label: "No edge shown", tone: "flat" },
  ahead: { label: "Ahead, not proven", tone: "flat" },
  lead: { label: "Lead: could be chance", tone: "pos" },
  candidate: { label: "Worth a forward test", tone: "pos" }
};

function tone(f: Figure): string | undefined {
  if (f.mean === null || f.games < EARLY_GAMES) return s.dim;
  return f.mean > 0 ? s.pos : f.mean < 0 ? s.neg : undefined;
}

function zLabel(f: Figure): string {
  return f.z === null ? "—" : `${f.z >= 0 ? "+" : "−"}${Math.abs(f.z).toFixed(1)}`;
}

/**
 * Every research report re-cut by league, market, book, price and timing (owner, 2026-12-10).
 * Pick the data (backfill or own bets) and the de-vig, toggle what is in, then read the
 * strategy table and the strategy × split grid. Read-only; nothing here places anything.
 */
export function ResearchExplorer({ data }: { data: ResearchExplorerDto }) {
  const zone = useTimeZone();
  const params = useSearchParams();
  const bets = useMemo(() => parseBets(data), [data]);
  const replayAt = data.replay_generated_at ?? null;
  const generatedAt = data.generated_at ?? null;
  const everything = useMemo(() => allFilters(bets), [bets]);
  const [source, setSource] = useState<Source>(params?.get("data") === "own" ? "own" : "backfill");
  const [basis, setBasis] = useState<Basis>(params?.get("devig") === "proportional" ? "proportional" : "robust");
  const [dimension, setDimension] = useState<Dimension>(
    DIMENSIONS.some((d) => d.id === params?.get("split")) ? (params?.get("split") as Dimension) : "league"
  );
  const [filters, setFilters] = useState<Filters>(() => filtersFromQuery(params ? new URLSearchParams(params.toString()) : null, everything));

  function sync(next: { source?: Source; basis?: Basis; dimension?: Dimension; filters?: Filters }) {
    const f = next.filters ?? filters;
    const query = filtersToQuery(f, everything);
    const src = next.source ?? source;
    const dev = next.basis ?? basis;
    const split = next.dimension ?? dimension;
    if (src === "own") query.set("data", "own");
    if (dev === "proportional") query.set("devig", "proportional");
    if (split !== "league") query.set("split", split);
    const text = query.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${text ? `?${text}` : ""}`);
  }

  function update(next: { source?: Source; basis?: Basis; dimension?: Dimension; filters?: Filters }) {
    if (next.source) setSource(next.source);
    if (next.basis) setBasis(next.basis);
    if (next.dimension) setDimension(next.dimension);
    if (next.filters) setFilters(next.filters);
    sync(next);
  }

  function toggle(d: Dimension, values: string[]) {
    const set = new Set(filters[d]);
    const allIn = values.every((v) => set.has(v));
    for (const v of values) {
      if (allIn) set.delete(v);
      else set.add(v);
    }
    update({ filters: { ...filters, [d]: set } });
  }

  function only(d: Dimension, value: string) {
    update({ filters: { ...filters, [d]: new Set([value]) } });
  }

  const inSource = useMemo(() => bets.filter((b) => b.source === source), [bets, source]);
  const shown = inSource.filter((b) => passes(b, filters));
  const games = (list: Bet[]) => new Set(list.map((b) => b.event)).size;
  const rows = strategyRows(bets, source, filters, basis);
  const table = grid(bets, source, filters, basis, dimension);
  const changed = (Object.keys(filters) as Dimension[]).some((d) => filters[d].size !== everything[d].size);

  // Games per value, with every other filter applied: what toggling it on would bring in.
  const countFor = (d: Dimension, value: string) => games(inSource.filter((b) => passes(b, filters, d) && b[d] === value));

  const leagues = valuesOf(inSource, "league");
  const sports = [...new Set(leagues.map(sportOf))].sort(
    (a, b) => (SPORTS.findIndex((x) => x.sport === a) + 1 || 99) - (SPORTS.findIndex((x) => x.sport === b) + 1 || 99)
  );

  return (
    <div className={x.wrap}>
      <p className={x.guard} style={{ marginTop: 0 }}>
        Every research report, re-cut. Choose the data and toggle leagues, markets, books, prices and timing in or out; the
        figures are recomputed exactly as the reports do (closing-line value averaged by game, ± one standard error). The
        more combinations you look at, the more will look good by chance, so the grid raises the bar with the number of
        combinations on screen.
      </p>

      <div className={x.controls} role="group" aria-label="What to include">
        <div className={x.line}>
          <small>DATA</small>
          <Seg on={source === "backfill"} onClick={() => update({ source: "backfill" })} title="Every strategy replayed over all saved scans since Dec 1">
            Backfill <span>{games(bets.filter((b) => b.source === "backfill"))} g</span>
          </Seg>
          <Seg on={source === "own"} onClick={() => update({ source: "own" })} title="The paper bets each strategy actually placed">
            Own bets <span>{games(bets.filter((b) => b.source === "own"))} g</span>
          </Seg>
          <small style={{ width: "auto", marginLeft: 18 }}>DE-VIG</small>
          <Seg on={basis === "robust"} onClick={() => update({ basis: "robust" })} title="Least favourable of proportional, power and Shin: the one entries are decided on">
            Conservative
          </Seg>
          <Seg on={basis === "proportional"} onClick={() => update({ basis: "proportional" })} title="Plain proportional de-vig: kinder to longshots">
            Proportional
          </Seg>
          {changed ? (
            <button className={`${x.mini} ${x.reset}`} onClick={() => update({ filters: everything })} type="button">
              RESET FILTERS
            </button>
          ) : null}
        </div>

        <div className={x.line}>
          <small>LEAGUE</small>
          {sports.map((sport) => {
            const members = leagues.filter((l) => sportOf(l) === sport);
            return (
              <span className={x.group} key={sport}>
                <button className={x.sport} onClick={() => toggle("league", members)} title={`All of ${sport.toLowerCase()} in or out`} type="button">
                  {sport.toUpperCase()}
                </button>
                {members.map((league) => (
                  <Chip key={league} count={countFor("league", league)} on={filters.league.has(league)} onClick={() => toggle("league", [league])} onOnly={() => only("league", league)}>
                    {league}
                  </Chip>
                ))}
              </span>
            );
          })}
          <AllNone d="league" everything={everything} filters={filters} update={update} />
        </div>

        {(["market", "venue", "price", "lead"] as Dimension[]).map((d) => (
          <div className={x.line} key={d}>
            <small>{DIMENSIONS.find((y) => y.id === d)!.label.toUpperCase()}</small>
            {valuesOf(inSource, d).map((value) => (
              <Chip key={value} count={countFor(d, value)} on={filters[d].has(value)} onClick={() => toggle(d, [value])} onOnly={() => only(d, value)}>
                {labelOf(d, value)}
              </Chip>
            ))}
            <AllNone d={d} everything={everything} filters={filters} update={update} />
          </div>
        ))}
      </div>

      <div className={s.cells} aria-label="Selection">
        <Cell label="GAMES IN VIEW" value={`${games(shown)}`} sub={`of ${games(inSource)} · ${shown.length} bets`} />
        <Cell label="DATA" value={source === "backfill" ? "BACKFILL" : "OWN BETS"} sub={basis === "robust" ? "conservative de-vig" : "proportional de-vig"} />
        <Cell label="COMBINATIONS ON SCREEN" value={`${table.looks}`} sub={`grid cells with ${EARLY_GAMES}+ games`} />
        <Cell label="BAR FOR THE BEST OF THEM" value={`${table.bar.toFixed(1)} SE`} sub={`fixed bar ${EVIDENCE_SE} SE on ${EVIDENCE_GAMES}+ games`} />
      </div>

      <h2 className={x.title}>
        STRATEGIES <small>with the filters above · sorted by tier</small>
      </h2>
      <div className={x.scroll}>
        <table className={x.table}>
          <thead>
            <tr>
              <th>STRATEGY</th>
              <th>GAMES</th>
              <th>CLV · FILTERED</th>
              <th>CLV · ALL BETS</th>
              <th>SE FROM ZERO</th>
              <th>STANDING</th>
              {source === "own" ? <th>PAPER P&amp;L (SETTLED)</th> : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              // A hand-picked combination meets the same raised bar as the grid.
              const st = standing(row.filtered, changed ? table.bar : EVIDENCE_SE);
              return (
                <tr key={row.id}>
                  <td className={`${x.strategy} ${x[`tier_${row.tier}`]}`}>
                    {row.name}
                    <span className={x.sub}>{row.id}</span>
                  </td>
                  <td className={x.num}>
                    {row.filtered.games}
                    <span className={x.sub}>{row.filtered.bets} bets</span>
                  </td>
                  <td className={`${x.num} ${tone(row.filtered)}`}>
                    {cents(row.filtered.mean)}
                    <span className={x.sub}>± {row.filtered.se === null ? "—" : cents(row.filtered.se).replace(/^[+−]/, "")}</span>
                  </td>
                  <td className={`${x.num} ${tone(row.all)}`}>
                    {cents(row.all.mean)}
                    <span className={x.sub}>{row.all.games} games</span>
                  </td>
                  <td className={x.num}>{zLabel(row.filtered)}</td>
                  <td className={`${x.standing} ${s[STANDING[st].tone] ?? ""}`}>{STANDING[st].label}</td>
                  {source === "own" ? (
                    <td className={`${x.num} ${row.filtered.pnl === null ? s.dim : row.filtered.pnl > 0 ? s.pos : row.filtered.pnl < 0 ? s.neg : ""}`}>
                      {usd(row.filtered.pnl)}
                      <span className={x.sub}>{row.filtered.settled} settled</span>
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h2 className={x.title}>
        SPLIT BY
        {DIMENSIONS.map((d) => (
          <button aria-pressed={dimension === d.id} className={x.chip} key={d.id} onClick={() => update({ dimension: d.id })} type="button">
            {d.label}
          </button>
        ))}
        <small>click a column to keep only it</small>
      </h2>
      <div className={x.scroll}>
        <table className={x.table}>
          <thead>
            <tr className={x.head}>
              <th>STRATEGY</th>
              {table.columns.map((col) => (
                <th key={col}>
                  <button onClick={() => only(dimension, col)} title={`Keep only ${labelOf(dimension, col)}`} type="button">
                    {labelOf(dimension, col)}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row) => (
              <tr key={row.id}>
                <td className={`${x.strategy} ${x[`tier_${row.tier}`]}`}>{row.name}</td>
                {row.cells.map((cell, i) => {
                  const st = standing(cell, table.bar);
                  return (
                    <td
                      className={`${x.cell} ${x[`cell_${st}`] ?? ""}`}
                      key={table.columns[i]}
                      title={`${row.name} · ${labelOf(dimension, table.columns[i])}: ${cell.games} games, ${cents(cell.mean)} ± ${cell.se === null ? "—" : cents(cell.se).replace(/^[+−]/, "")}, ${zLabel(cell)} SE — ${STANDING[st].label}`}
                    >
                      <span className={`${x.num} ${cell.games ? tone(cell) : s.dim}`}>{cell.games ? cents(cell.mean) : "—"}</span>
                      <span className={x.sub}>
                        {cell.games} g{cell.z === null ? "" : ` · ${zLabel(cell)}`}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className={x.legend}>
        <span>
          <i style={{ background: "var(--dim)" }} />
          Grey: under {EARLY_GAMES} games, not judged
        </span>
        <span>
          <i className={x.cell_lead} />
          {EVIDENCE_SE}+ SE: a lead, could be chance among {table.looks} combinations
        </span>
        <span>
          <i className={x.cell_candidate} />
          {table.bar.toFixed(1)}+ SE on {EVIDENCE_GAMES}+ games: worth its own forward test
        </span>
      </div>

      <p className={x.guard}>
        <b>A combination found here is a lead, not evidence.</b> It was picked because it looked good on these same games,
        so its figure is flattering. The honest test is to run it from now on as its own paper research strategy and judge
        it only on new games. Backfill and own bets cover mostly the same games, so agreement between them is not a second
        test. Strategies are subsets of best venue, so their figures overlap too.
      </p>
      <p className={s.dim} style={{ fontSize: 12, marginTop: 10 }}>
        Only scored bets are shown: bets awaiting the start, and spreads or totals whose line moved too far to score (mostly
        against the bet), are left out, as are bets flagged as bad data.
        {replayAt ? ` Backfill updated ${fmt(replayAt, zone)}.` : ""}
        {generatedAt ? ` Own bets as of ${fmt(generatedAt, zone)} (refreshed at most every 10 min).` : ""}
      </p>
    </div>
  );
}

function fmt(iso: string, zone: string) {
  return new Date(iso).toLocaleString("en-US", { timeZone: zone, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

function Seg({ on, onClick, title, children }: { on: boolean; onClick: () => void; title: string; children: React.ReactNode }) {
  return (
    <button aria-pressed={on} className={x.chip} onClick={onClick} title={title} type="button">
      {children}
    </button>
  );
}

function Chip({ on, count, onClick, onOnly, children }: { on: boolean; count: number; onClick: () => void; onOnly: () => void; children: React.ReactNode }) {
  return (
    <button
      aria-pressed={on}
      className={x.chip}
      onClick={onClick}
      onDoubleClick={onOnly}
      title="Click: in or out · double-click: only this"
      type="button"
    >
      {children}
      <span>{count}</span>
    </button>
  );
}

function AllNone({
  d,
  everything,
  filters,
  update
}: {
  d: Dimension;
  everything: Filters;
  filters: Filters;
  update: (next: { filters: Filters }) => void;
}) {
  return (
    <span className={x.group} style={{ marginLeft: "auto" }}>
      <button className={x.mini} onClick={() => update({ filters: { ...filters, [d]: new Set(everything[d]) } })} type="button">
        ALL
      </button>
      <button className={x.mini} onClick={() => update({ filters: { ...filters, [d]: new Set() } })} type="button">
        NONE
      </button>
    </span>
  );
}

function Cell({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className={s.cell}>
      <span>{label}</span>
      <b>{value}</b>
      <span>{sub}</span>
    </div>
  );
}


/**
 * The research lab's strategy board (owner, 2026-12-08: "easier to track our current
 * strategies, the live ones, the paper ones, the new test strategies"). Every strategy the
 * backend runs, grouped by what it is for, with its own evidence: closing-line value of its
 * own bets, of its replay over the saved scans (backfill), and how far it is from the
 * evaluation bar fixed before any result (about 100 closed games and closing-line value above
 * zero by more than two standard errors). View models only: every number comes from the
 * backend reports (`lib/research/types.ts`); nothing here is computed from trades.
 */
import { MAKER_STRATEGY_ID } from "@/lib/research/adapter";
import { BEST_STRATEGY_ID, LEAD_STRATEGY_ID, RESEARCH_STRATEGY_LABELS } from "@/lib/research/books";
import type {
  ClosingLineCohortDto,
  PerformanceSummaryDto,
  ResearchReplayStrategyDto,
  TradeClosingLineReportDto
} from "@/lib/research/types";

export const TAKER_STRATEGY_ID = "ssd-paper-ev";


/** The evaluation bar (backend `nfr.paper_research`, fixed 2026-12-07 before any result). */
export const EVIDENCE_GAMES = 100;
export const EVIDENCE_SE = 2;
/** Below this many closed games a figure is shown but not judged. */
export const EARLY_GAMES = 30;

export type Tier = "live" | "paper" | "test" | "retired";
export type Tone = "pos" | "neg" | "flat" | "dim";

interface CatalogueEntry {
  name: string;
  tier: Tier;
  rule: string;
  question: string;
}

/** Plain-language rule and question per strategy (backend docstrings are the source). */
export const STRATEGY_CATALOGUE: Record<string, CatalogueEntry> = {
  [BEST_STRATEGY_ID]: {
    name: "Best venue",
    tier: "live",
    rule: "One $10 bet per game on whichever of Kalshi, Novig and ProphetX pays most after fees, when Pinnacle's no-vig price beats it.",
    question: "The strategy real money copies when it is switched on (real bets need 0.5¢+ per contract)."
  },
  [TAKER_STRATEGY_ID]: {
    name: "Kalshi taker",
    tier: "paper",
    rule: "$10 at the Kalshi ask on every side Pinnacle's no-vig price beats after the fee.",
    question: "The original Kalshi-only strategy, kept as a baseline."
  },
  [LEAD_STRATEGY_ID]: {
    name: RESEARCH_STRATEGY_LABELS[LEAD_STRATEGY_ID],
    tier: "test",
    rule: "Best-venue bets only when Pinnacle moved 0.5¢+ toward the side in the last 3–15 min and the book did not.",
    question: "Are real edges the ones where Pinnacle moved first?"
  },
  "ssd-paper-steam": {
    name: RESEARCH_STRATEGY_LABELS["ssd-paper-steam"],
    tier: "test",
    rule: "As “Pinnacle moved first”, with a Pinnacle move of 2¢ or more.",
    question: "Do clear stale-book cases beat the close?"
  },
  "ssd-paper-persist": {
    name: RESEARCH_STRATEGY_LABELS["ssd-paper-persist"],
    tier: "test",
    rule: "Best-venue bets only when the edge was already there 45–180 s earlier.",
    question: "Are one-scan edges noise?"
  },
  "ssd-paper-fresh": {
    name: RESEARCH_STRATEGY_LABELS["ssd-paper-fresh"],
    tier: "test",
    rule: "Best-venue bets only on a Pinnacle quote at most 15 s old (120 s is allowed).",
    question: "Do older reference prices create false edges?"
  },
  "ssd-paper-late": {
    name: RESEARCH_STRATEGY_LABELS["ssd-paper-late"],
    tier: "test",
    rule: "Best-venue bets only on games starting within 60 min.",
    question: "Is Pinnacle sharpest near the start?"
  },
  "ssd-paper-early": {
    name: RESEARCH_STRATEGY_LABELS["ssd-paper-early"],
    tier: "test",
    rule: "Best-venue bets only on games 6 h or more away.",
    question: "Are early lines softer? (The control for “last hour”.)"
  },
  "ssd-paper-mid": {
    name: RESEARCH_STRATEGY_LABELS["ssd-paper-mid"],
    tier: "test",
    rule: "Best-venue bets only at prices of 30–70¢.",
    question: "Do de-vig errors at extreme prices create false edges?"
  },
  "ssd-paper-major": {
    name: RESEARCH_STRATEGY_LABELS["ssd-paper-major"],
    tier: "test",
    rule: "Best-venue bets only in the NFL, NBA, NHL, MLB, EPL and Champions League.",
    question: "Are college lines softer than Pinnacle's?"
  },
  "ssd-paper-no-longshot": {
    name: RESEARCH_STRATEGY_LABELS["ssd-paper-no-longshot"],
    tier: "test",
    rule: "Best-venue bets only at 30¢ or more.",
    question: "Longshots lost the most to the close: does skipping them help?"
  },
  "ssd-paper-pct": {
    name: RESEARCH_STRATEGY_LABELS["ssd-paper-pct"],
    tier: "test",
    rule: "Best-venue bets only when expected profit is 1% or more of the price paid.",
    question: "A percentage minimum instead of the flat 0.5¢ per contract."
  },
  "ssd-paper-within6h": {
    name: RESEARCH_STRATEGY_LABELS["ssd-paper-within6h"],
    tier: "test",
    rule: "No bet on a game until 6 h before its start; then the game's best bet each scan.",
    question: "Does committing later get better prices than first-come?"
  },
  [MAKER_STRATEGY_ID]: {
    name: "Kalshi maker",
    tier: "retired",
    rule: "Rested simulated bids below the Kalshi ask.",
    question: "Retired 2026-11-15: many fills came on bids no fresh Pinnacle price had confirmed."
  }
};

export interface ClvFigure {
  label: string;
  tone: Tone;
  games: number;
  mean: number | null;
  se: number | null;
}

export interface Evidence {
  /** Which figure the verdict is judged on. */
  basis: "own bets" | "backfill" | "none";
  games: number;
  /** Closed games toward the 100-game bar, 0–1. */
  progress: number;
  /** Mean ÷ standard error, when both exist. */
  z: number | null;
  verdict: string;
  tone: Tone;
}

export interface StrategyView {
  id: string;
  name: string;
  tier: Tier;
  rule: string;
  question: string;
  status: string;
  statusTone: "hot" | "accent" | "dim" | "plain";
  bets: number | null;
  awaiting: number | null;
  own: ClvFigure | null;
  backfill: (ClvFigure & { note: string | null }) | null;
  paperPnl: { label: string; tone: Tone; record: string } | null;
  evidence: Evidence;
}

export interface BoardSection {
  tier: Tier;
  title: string;
  note: string;
  strategies: StrategyView[];
}

export interface LiveMoney {
  armed: boolean;
  netPnl: number;
  todayPnl: number;
  openPositions: number;
}

export interface StrategyBoard {
  sections: BoardSection[];
  testing: number;
  /** The test strategy nearest the bar (highest z with enough games), if any. */
  leader: { name: string; label: string } | null;
  live: LiveMoney | null;
  replayAt: string | null;
  replayCheck: string | null;
}

function cents(value: number, digits = 2): string {
  const amount = value * 100;
  const sign = amount > 0 ? "+" : amount < 0 ? "−" : "";
  return `${sign}${Math.abs(amount).toFixed(digits)}¢`;
}

function usd(value: number): string {
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}$${Math.abs(value).toFixed(2)}`;
}

function toneOf(value: number | null | undefined): Tone {
  if (value === null || value === undefined) return "dim";
  return value > 0 ? "pos" : value < 0 ? "neg" : "flat";
}

function figure(
  mean: number | null | undefined,
  se: number | null | undefined,
  games: number
): ClvFigure | null {
  if (mean === null || mean === undefined || games === 0) return null;
  return {
    label: `${cents(mean)}${se === null || se === undefined ? "" : ` ± ${cents(se).replace(/^[+−]/, "")}`}`,
    // Coloured only once judged (30 games), as the results table does.
    tone: games >= EARLY_GAMES ? toneOf(mean) : "dim",
    games,
    mean,
    se: se ?? null
  };
}

function fromCohort(cohort: ClosingLineCohortDto | undefined): ClvFigure | null {
  if (!cohort) return null;
  return figure(cohort.mean_net_clv_by_event, cohort.standard_error_by_event, cohort.closed_events);
}

function fromReplay(summary: ResearchReplayStrategyDto | undefined): StrategyView["backfill"] {
  if (!summary) return null;
  const base = figure(summary.mean_net_clv_by_event, summary.standard_error_by_event, summary.closed_events);
  if (!base) return null;
  const against = summary.censored_line_moved?.against ?? 0;
  const bounded = summary.mean_net_clv_by_event_with_bounds;
  return {
    ...base,
    note:
      against > 0 && bounded !== null && bounded !== undefined
        ? `${cents(bounded)} counting ${against} bet${against === 1 ? "" : "s"} whose line moved too far to score`
        : null
  };
}

/** The verdict against the fixed bar: judged on own bets once they have 30 games, else the backfill. */
export function judge(own: ClvFigure | null, backfill: ClvFigure | null): Evidence {
  const pick =
    own && own.games >= EARLY_GAMES
      ? { basis: "own bets" as const, f: own }
      : backfill
        ? { basis: "backfill" as const, f: backfill }
        : own
          ? { basis: "own bets" as const, f: own }
          : null;
  if (!pick) {
    return { basis: "none", games: 0, progress: 0, z: null, verdict: "No closed games yet", tone: "dim" };
  }
  const { f } = pick;
  const z = f.mean !== null && f.se ? f.mean / f.se : null;
  const progress = Math.min(1, f.games / EVIDENCE_GAMES);
  let verdict: string;
  let tone: Tone;
  if (f.games < EARLY_GAMES) {
    verdict = `Too early: ${f.games} of ${EVIDENCE_GAMES} games`;
    tone = "dim";
  } else if (z !== null && z > EVIDENCE_SE && f.games >= EVIDENCE_GAMES) {
    verdict = "Clears the bar: beats the close";
    tone = "pos";
  } else if (z !== null && z > EVIDENCE_SE) {
    verdict = `Promising: needs ${EVIDENCE_GAMES - f.games} more games`;
    tone = "pos";
  } else if ((f.mean ?? 0) > 0) {
    verdict = `Ahead, not proven (${z === null ? "—" : z.toFixed(1)} SE; needs ${EVIDENCE_SE})`;
    tone = "flat";
  } else if (z !== null && z < -EVIDENCE_SE) {
    verdict = "Losing to the close";
    tone = "neg";
  } else {
    verdict = "No edge shown yet";
    tone = "flat";
  }
  return { basis: pick.basis, games: f.games, progress, z, verdict, tone };
}

interface BoardInputs {
  tradeClv: TradeClosingLineReportDto | null;
  performance: PerformanceSummaryDto | null;
  live: LiveMoney | null;
}

export function buildStrategyBoard({ tradeClv, performance, live }: BoardInputs): StrategyBoard {
  const replay = tradeClv?.research_replay ?? null;
  const pnl = new Map((performance?.breakdown_by_strategy ?? []).map((row) => [row.strategy_id, row]));

  const view = (id: string): StrategyView => {
    const entry = STRATEGY_CATALOGUE[id];
    const research = entry.tier === "test";
    const cohort = research ? tradeClv?.by_research_strategy?.[id] : tradeClv?.by_strategy?.[id];
    const own = fromCohort(cohort);
    const backfill = fromReplay(replay?.by_strategy?.[id]);
    const row = pnl.get(id);
    const status =
      entry.tier === "live"
        ? live === null
          ? "REAL MONEY: UNKNOWN"
          : live.armed
            ? "REAL MONEY ON"
            : "REAL MONEY OFF · PAPER"
        : entry.tier === "paper"
          ? "PAPER"
          : entry.tier === "test"
            ? "TESTING · PAPER"
            : "RETIRED";
    return {
      id,
      name: entry.name,
      tier: entry.tier,
      rule: entry.rule,
      question: entry.question,
      status,
      statusTone: entry.tier === "live" ? (live?.armed ? "hot" : "accent") : entry.tier === "retired" ? "dim" : "plain",
      bets: cohort ? cohort.candidates : null,
      awaiting: cohort ? cohort.awaiting_close : null,
      own,
      backfill,
      paperPnl:
        row && row.closed_trades > 0
          ? {
              label: usd(row.realized_net_pnl),
              tone: toneOf(row.realized_net_pnl),
              record: `${row.wins}W–${row.losses}L · ${row.open_trades} open`
            }
          : null,
      evidence: judge(own, backfill)
    };
  };

  const ids = (tier: Tier) => Object.keys(STRATEGY_CATALOGUE).filter((id) => STRATEGY_CATALOGUE[id].tier === tier);
  const testing = ids("test").map(view);
  const ranked = testing
    .filter((s) => s.evidence.z !== null && s.evidence.games >= EARLY_GAMES)
    .sort((a, b) => (b.evidence.z ?? 0) - (a.evidence.z ?? 0));
  const leader = ranked[0]
    ? { name: ranked[0].name, label: `${(ranked[0].evidence.z ?? 0).toFixed(1)} SE · ${ranked[0].evidence.games} g` }
    : null;
  const check = replay?.check_against_live_best;

  return {
    sections: [
      {
        tier: "live",
        title: "LIVE · REAL MONEY",
        note: live?.armed
          ? "Real money is on: each paper bet below is copied with real money when it clears the real-money checks."
          : "Real money is off: this strategy keeps trading on paper. Turn real money on with the Paper/Live switch.",
        strategies: ids("live").map(view)
      },
      {
        tier: "paper",
        title: "PAPER",
        note: "Simulated $10 bets, never sent to a book.",
        strategies: ids("paper").map(view)
      },
      {
        tier: "test",
        title: "TESTING · RESEARCH",
        note: `Paper only, never copied by real money. Each takes the best-venue bets that pass one extra test. None is considered for real money before about ${EVIDENCE_GAMES} closed games and closing-line value above zero by more than ${EVIDENCE_SE} standard errors.`,
        strategies: testing
      },
      {
        tier: "retired",
        title: "RETIRED",
        note: "Kept for the record; places nothing.",
        strategies: ids("retired").map(view)
      }
    ],
    testing: testing.length,
    leader,
    live,
    replayAt: replay?.generated_at ?? null,
    replayCheck: check ? `Replay check: same bet as the real best-venue strategy on ${check.same_bet} of ${check.live_events} games.` : null
  };
}

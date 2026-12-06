/**
 * Everything the home page (Up Next) shows, as one flat, numeric view. Server-only: it reads
 * the same services the other pages use — real-money status, active opportunities, open paper
 * trades, system health and the sports board — and reduces them to plain values.
 *
 * Read-only: nothing here can change the arm switch or a book switch, and nothing calls a venue.
 * No fabricated data: when the trading backend can't be reached, the money and edge parts are
 * empty and the page says so. Invented sample data (./sample.ts) is only served by a local
 * development server and only when asked for with ?sample=1, labelled on screen.
 */
import { trackedTeamMap } from "@/config/tracked-teams";
import { getLiveStatus } from "@/lib/live/backend";
import type { LiveOrderDto, LiveStatusDto } from "@/lib/live/types";
import { balanceView, booksOn, venueLabel, venueState } from "@/lib/live/view";
import { formatMarketLabel, formatSelectionLabel } from "@/lib/research/adapter";
import { getActiveOpportunities, getOpenDemoTrades, getSystemHealth } from "@/lib/research/service";
import type { DemoTradeDto, OpportunityDto } from "@/lib/research/types";
import { getPageDashboardPayload } from "@/lib/sports/service";
import type { DashboardLeague, DashboardPayload, DashboardTeam, TeamKey } from "@/lib/sports/types";
import { leaguePackage, watchLink } from "@/lib/sports/watch-links";

import { getGameScores, type GameScore } from "./scores";
import { getGameStreams, type GameStream } from "./streams";

export type Health = "ok" | "warn" | "critical" | "unknown";
export type VenueId = "kalshi" | "novig" | "prophetx";

export interface HomeVenue {
  id: VenueId;
  label: string;
  state: "trading" | "paused" | "not_ready" | "off";
  stateLabel: string;
  detail: string;
  balance: number | null;
  open: number;
  netPnl: number | null;
}

/** Real-money figures from the backend's live status. */
export interface HomeMoney {
  armed: boolean;
  tradingActive: boolean;
  booksOn: string[];
  todayPnl: number;
  lossUsed: number;
  lossLimit: number;
  openPositions: number;
  openCost: number;
  openExpected: number | null;
  netPnl: number;
  executorOnline: boolean;
  venues: HomeVenue[];
}

export interface HomeEdge {
  id: string;
  event: string;
  home: string;
  away: string;
  league: string;
  startsAt: string | null;
  market: string;
  selection: string;
  book: string;
  price: number | null;
  fair: number | null;
  ev: number | null;
}

export interface HomePosition {
  id: string;
  event: string;
  league: string;
  bet: string;
  venue: string;
  price: number | null;
  cost: number | null;
  expectedPnl: number | null;
  startsAt: string | null;
  settledAt: string | null;
  state: "open" | "won" | "lost" | "push" | "unfilled" | "other";
  netPnl: number | null;
  /** true: a real-money order; false: a paper trade. */
  real: boolean;
}

export interface HomeChannel {
  name: string;
  /** Where it streams, from lib/sports/watch-links.ts; null when no streaming home is known. */
  app: string | null;
  url: string | null;
  /** The team's usual channel, assumed because the feed listed none for this game. */
  inferred: boolean;
}

/** A tracked (favourite) team and its live or next game. */
export interface HomeTeam {
  teamKey: string;
  team: string;
  shortName: string;
  league: string;
  opponent: string | null;
  homeAway: "home" | "away" | "neutral" | null;
  state: "live" | "upcoming" | "season-complete" | "source-error";
  startTime: string | null;
  score: { team: number; opponent: number } | null;
  statusText: string | null;
  record: string | null;
  ranking: string | null;
  standing: string | null;
  url: string | null;
  logoUrl: string | null;
  color: string;
  form: ("W" | "L" | "T")[];
  channels: HomeChannel[];
  /** The league's out-of-market package, offered when no channel is listed. */
  fallback: { app: string; url: string } | null;
}

export interface HomeSnapshot {
  source: "live" | "sample";
  generatedAt: string;
  /** Parts that could not be loaded, in words, for the notice at the top of the page. */
  problems: string[];
  /** null when the real-money status could not be read. */
  money: HomeMoney | null;
  edges: HomeEdge[];
  /** Open bets: real-money positions, plus open paper trades while real money is off. */
  positions: HomePosition[];
  /** Recent settled real-money bets. */
  settled: HomePosition[];
  system: { status: Health; headline: string; checks: { label: string; status: Health; summary: string }[] } | null;
  teams: HomeTeam[];
  /** When the sports board was built (null when it failed), so the page can renew a stale one. */
  boardGeneratedAt: string | null;
  /** Game streams listed on ppv.st, matched to games in lib/home/games.ts. */
  streams: GameStream[];
  /** Today's ESPN scoreboards: in-play games and live scores (lib/home/scores.ts). */
  scores: GameScore[];
}

const num = (value: string | number | null | undefined): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

export function edgeFrom(dto: OpportunityDto): HomeEdge {
  const event = dto.event;
  const latest = dto.latest_observation ?? null;
  return {
    id: dto.opportunity_id,
    event: event?.display_name ?? "Unknown event",
    home: event?.home_participant ?? "",
    away: event?.away_participant ?? "",
    league: event?.league ?? "",
    startsAt: event?.scheduled_start ?? null,
    market: formatMarketLabel(dto.market, dto.selection),
    selection: dto.selection_label || formatSelectionLabel(dto.selection, dto.market, event),
    book: dto.market?.venue ?? "kalshi",
    price: latest?.market_price ?? null,
    fair: latest?.fair_probability ?? null,
    ev: latest?.expected_return ?? dto.best_expected_return ?? null
  };
}

export function positionFromOrder(order: LiveOrderDto): HomePosition {
  const result = (order.market_result ?? "").toLowerCase();
  const net = num(order.net_pnl);
  let state: HomePosition["state"] = "other";
  if (order.position_status === "open") state = "open";
  else if (order.position_status === "settled") {
    state =
      result.includes("push") || result.includes("void")
        ? "push"
        : net !== null && net > 0
          ? "won"
          : net !== null && net < 0
            ? "lost"
            : "push";
  } else if (["no_fill", "skipped", "rejected"].includes(order.status)) state = "unfilled";
  return {
    id: order.live_order_id,
    event: order.event_name ?? order.ticker,
    league: order.league ?? "",
    bet: order.bet_label || order.ticker,
    venue: order.venue ?? "kalshi",
    price: num(order.contract_price),
    cost: num(order.fill_cost) ?? num(order.max_cost),
    expectedPnl: num(order.expected_pnl),
    startsAt: order.scheduled_start,
    settledAt: order.settled_at,
    state,
    netPnl: net,
    real: true
  };
}

export function positionFromTrade(trade: DemoTradeDto): HomePosition {
  return {
    id: trade.demo_trade_id,
    event: trade.event?.display_name ?? "Unknown event",
    league: trade.event?.league ?? "",
    bet: trade.selection_label || formatSelectionLabel(trade.selection, trade.market, trade.event),
    venue: trade.venue ?? "kalshi",
    price: trade.entry_price,
    cost: trade.stake,
    expectedPnl: trade.entry_expected_return === null ? null : trade.entry_expected_return * trade.stake,
    startsAt: trade.event?.scheduled_start ?? null,
    settledAt: trade.closed_at,
    state: "open",
    netPnl: null,
    real: false
  };
}

export function moneyFrom(status: LiveStatusDto): HomeMoney {
  const venues = (["kalshi", "novig", "prophetx"] as VenueId[]).map((id): HomeVenue => {
    const v = venueState(status, id);
    const balance = balanceView(status, id);
    const totals = status.totals.by_venue?.[id];
    return {
      id,
      label: venueLabel(id),
      state: v.state,
      stateLabel: v.label,
      detail: v.detail,
      // Novig trades from its "sillysportsdash-live" subaccount (owner, 2026-12-06): show that,
      // never the main wallet, and nothing ("—") when the subaccount could not be read.
      balance: id === "novig" ? num(status.balances?.novig?.subaccount) : balance ? num(balance.value.replace(/[$,]/g, "")) : null,
      open: totals?.open ?? status.positions.filter((p) => (p.venue ?? "kalshi") === id).length,
      netPnl: num(totals?.net_pnl)
    };
  });
  return {
    armed: status.control.armed,
    tradingActive: status.trading_active,
    booksOn: booksOn(status),
    todayPnl: num(status.today.realized_pnl) ?? 0,
    lossUsed: num(status.today.loss_used) ?? 0,
    lossLimit: num(status.limits.max_daily_loss) ?? 0,
    openPositions: status.exposure.open_positions,
    openCost: num(status.exposure.open_cost) ?? 0,
    openExpected: num(status.exposure.open_expected_pnl),
    netPnl: num(status.totals.net_pnl) ?? 0,
    executorOnline: status.executor.online,
    venues
  };
}

export function teamFrom(team: DashboardTeam): HomeTeam {
  const ctx = team.seasonContext ?? null;
  return withTeamDetails({
    teamKey: team.teamKey,
    team: team.displayName,
    league: team.league,
    opponent: team.opponent,
    homeAway: team.homeAway,
    state: team.state,
    startTime: team.startTime,
    score: team.score,
    statusText: team.statusText ?? null,
    record: ctx?.record ?? null,
    ranking: ctx?.ranking ?? null,
    standing: ctx?.standing ?? null,
    url: team.gameUrl ?? null,
    form: (ctx?.recentResults ?? []).slice(-5).map((r) => r.outcome),
    broadcasts: team.broadcasts.map((b) => ({ name: b.name, inferred: Boolean(b.inferred) }))
  });
}

type TeamBase = Omit<HomeTeam, "shortName" | "logoUrl" | "color" | "channels" | "fallback"> & {
  broadcasts: { name: string; inferred: boolean }[];
};

/** Adds logo, colour and stream links from config/tracked-teams.ts and watch-links.ts. */
export function withTeamDetails({ broadcasts, ...team }: TeamBase): HomeTeam {
  const config = trackedTeamMap.get(team.teamKey as TeamKey);
  const pkg = leaguePackage(team.league as DashboardLeague);
  return {
    ...team,
    shortName: config?.shortName ?? team.team,
    logoUrl: config?.logoUrl ?? null,
    color: config?.primaryColor ?? "#334155",
    channels: broadcasts.map(({ name, inferred }) => {
      const link = watchLink(name);
      return { name, app: link?.label ?? null, url: link?.url ?? null, inferred };
    }),
    fallback: broadcasts.length === 0 && pkg ? { app: pkg.label, url: pkg.url } : null
  };
}

/**
 * Edges worth showing now: positive expected return at the latest quote, best first. The
 * backend keeps an opportunity "active" after its price moves against it (2026-12-06: 71 of
 * 78 games showed an "edge", many at −1% or worse); at today's price those are not edges.
 */
export function currentEdges(edges: HomeEdge[]): HomeEdge[] {
  return edges.filter((e) => e.ev !== null && e.ev > 0).sort((a, b) => (b.ev ?? 0) - (a.ev ?? 0));
}

const HEALTH: Record<string, Health> = { ok: "ok", warn: "warn", critical: "critical" };

/** ?sample=1 is honoured by a local development server only; production never invents data. */
export function sampleAllowed(): boolean {
  return process.env.NODE_ENV === "development";
}

export async function loadHomeSnapshot({ sample = false }: { sample?: boolean } = {}): Promise<HomeSnapshot> {
  if (sample && sampleAllowed()) {
    const { sampleSnapshot } = await import("./sample");
    return sampleSnapshot();
  }

  const [live, opportunities, system, board, streams, scores] = await Promise.all([
    getLiveStatus().then(
      (data) => ({ data, error: null as string | null }),
      (error: unknown) => ({ data: null, error: error instanceof Error ? error.message : "request failed" })
    ),
    getActiveOpportunities("all"),
    getSystemHealth(),
    getPageDashboardPayload().catch(() => null as DashboardPayload | null),
    getGameStreams(),
    getGameScores()
  ]);

  // Paper trades only matter while real money is off (or its state is unknown).
  const paper = live.data?.control.armed ? null : await getOpenDemoTrades();

  const problems = [
    live.error ? `Real-money status unavailable (${live.error})` : null,
    opportunities.error ? `Edges unavailable (${opportunities.error})` : null,
    paper?.error ? `Paper trades unavailable (${paper.error})` : null,
    system.error ? `System health unavailable (${system.error})` : null,
    board ? null : "Team schedules unavailable"
  ].filter((p): p is string => Boolean(p));

  const real = live.data ? live.data.positions.map(positionFromOrder).filter((p) => p.state === "open") : [];
  const paperOpen = (paper?.data?.items ?? []).filter((t) => t.status === "open").map(positionFromTrade);
  const settled = live.data
    ? live.data.recent_orders
        .map(positionFromOrder)
        .filter((p) => p.state === "won" || p.state === "lost" || p.state === "push")
        .sort((a, b) => (b.settledAt ?? "").localeCompare(a.settledAt ?? ""))
    : [];

  return {
    source: "live",
    generatedAt: new Date().toISOString(),
    problems,
    money: live.data ? moneyFrom(live.data) : null,
    edges: currentEdges((opportunities.data?.items ?? []).map(edgeFrom)),
    positions: [...real, ...paperOpen],
    settled: settled.slice(0, 12),
    system: system.data
      ? {
          status: HEALTH[system.data.status] ?? "unknown",
          headline:
            system.data.status === "ok"
              ? "All systems normal"
              : `${system.data.counts.critical ?? 0} critical · ${system.data.counts.warn ?? 0} warnings`,
          checks: system.data.checks.map((c) => ({ label: c.label, status: HEALTH[c.status] ?? "unknown", summary: c.summary }))
        }
      : null,
    teams: board ? board.teams.map(teamFrom) : [],
    boardGeneratedAt: board?.generatedAt ?? null,
    streams,
    scores
  };
}

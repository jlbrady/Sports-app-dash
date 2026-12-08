import { BEST_STRATEGY_ID, RESEARCH_STRATEGY_LABELS, bookLabel, isResearchStrategy } from "@/lib/research/books";
import { compareSortValues } from "@/lib/ui/sort";
import type {
  BestVenueAlternativeView,
  BestVenueCandidateDto,
  DataEnvironment,
  DemoTradeDto,
  DemoTradeStatus,
  HealthDto,
  MarketDto,
  ObservationDto,
  ObservationListItemDto,
  ObservationListItemView,
  ObservationView,
  OpportunityDto,
  OpportunityStatus,
  OpportunityView,
  PerformancePointDto,
  PerformancePointView,
  PerformanceSummaryDto,
  LeaguePerformanceView,
  LineSourcePerformanceDto,
  PerformanceView,
  ResearchDataSource,
  TradeView,
  HealthView,
  BudgetRowView,
  MonitoringDto,
  MonitoringView,
  ProspectiveDecisionDto,
  ProspectiveDecisionView,
  ClosingLineItemDto,
  ClosingLineItemView,
  ClosingLineCohortDto,
  ClosingLineReportDto,
  TradeClosingLineReportDto,
  ResearchReplayDto,
  TradeClosingLineRowView,
  ClosingLineStatus,
  ClosingLineView
} from "@/lib/research/types";
import { DEFAULT_ZONE, zoneLabel } from "@/lib/time-zone";

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(zone: string, style: "dateTime" | "date" | "dateLong") {
  const key = `${zone}|${style}`;
  let f = formatters.get(key);
  if (!f) {
    const options: Intl.DateTimeFormatOptions =
      style === "dateTime"
        ? { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }
        : style === "date"
          ? { month: "short", day: "numeric" }
          : { month: "short", day: "numeric", year: "numeric" };
    f = new Intl.DateTimeFormat("en-US", { ...options, timeZone: zone });
    formatters.set(key, f);
  }
  return f;
}

function parse(value: string | null | undefined) {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** "Dec 6, 1:00 PM ET", in the viewer's zone (lib/time-zone.ts; US Eastern by default). */
export function formatEtDateTime(value: string | null | undefined, zone: string = DEFAULT_ZONE) {
  const parsed = parse(value);
  return parsed ? `${formatter(zone, "dateTime").format(parsed)} ${zoneLabel(zone, parsed)}` : "—";
}

export function formatEtDate(value: string | null | undefined, zone: string = DEFAULT_ZONE) {
  const parsed = parse(value);
  return parsed ? formatter(zone, "date").format(parsed) : "—";
}

export function formatEtDateLong(value: string | null | undefined, zone: string = DEFAULT_ZONE) {
  const parsed = parse(value);
  return parsed ? `${formatter(zone, "dateLong").format(parsed)} ${zoneLabel(zone, parsed)}` : "—";
}

/** Probabilities/edges arrive as decimals in [0,1]; the UI renders percentage points. */
export function formatPercentFromDecimal(value: number | null | undefined, digits = 1) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "not provided";
  }

  return `${(value * 100).toFixed(digits)}%`;
}

export function formatSignedPercentFromDecimal(value: number | null | undefined, digits = 1) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "not provided";
  }

  const percent = value * 100;

  return `${percent > 0 ? "+" : ""}${percent.toFixed(digits)}%`;
}

/** Probability edge in percentage points, e.g. 0.034 → "3.4 pts". */
export function formatEdgePoints(value: number | null | undefined, digits = 1) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "not provided";
  }

  const points = value * 100;

  return `${points > 0 ? "+" : ""}${points.toFixed(digits)} pts`;
}

export function formatCurrency(value: number | null | undefined, options?: { signed?: boolean }) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "not provided";
  }

  const formatted = `$${Math.abs(value).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;

  if (!options?.signed) {
    return value < 0 ? `-${formatted}` : formatted;
  }

  return `${value > 0 ? "+" : value < 0 ? "-" : ""}${formatted}`;
}

export function formatQuoteAge(seconds: number | null | undefined) {
  if (seconds === null || seconds === undefined || Number.isNaN(seconds)) {
    return "age unknown";
  }

  if (seconds < 90) {
    return `${Math.round(seconds)}s old`;
  }

  if (seconds < 3600) {
    return `${(seconds / 60).toFixed(1)}m old`;
  }

  return `${(seconds / 3600).toFixed(1)}h old`;
}

export function formatLiquidity(value: number | null | undefined) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "liquidity not provided";
  }

  return `${value.toLocaleString("en-US", { maximumFractionDigits: 0 })} contracts available`;
}

export function formatEnvironment(value: DataEnvironment | null | undefined) {
  const labels: Record<DataEnvironment, string> = {
    live: "Live",
    synthetic: "Synthetic",
    mixed: "Mixed live + synthetic",
    none: "No data"
  };

  return value ? labels[value] ?? value : "Provenance unknown";
}

/**
 * Market label from contract fields: type, strike and period. A spread's stored strike is
 * home-anchored, so with a HOME/AWAY `selection` the line is left to the selection label,
 * which carries the selected side's own signed line (bug hunt H10).
 */
/** DRAW or NOT_<outcome>: a side that only exists on a soccer three-way result contract. */
export function isThreeWaySelection(selection?: string | null) {
  const normalized = (selection ?? "").toUpperCase();
  return normalized === "DRAW" || normalized.startsWith("NOT_");
}

export function formatMarketLabel(market: MarketDto | null | undefined, selection?: string | null) {
  if (!market) {
    return "market not provided";
  }

  // Soccer result contracts (backend nfr.three_way) settle after 90 minutes plus stoppage time.
  const threeWay = isThreeWaySelection(selection) || (market.yes_side ?? "").toUpperCase() === "DRAW";
  const base =
    market.market_type === "MONEY"
      ? threeWay
        ? "Match result (90 min)"
        : "Moneyline"
      : market.market_type === "SPREAD"
        ? "Spread"
        : "Total";
  const sideLine = spreadSideLine(market, selection) !== null;
  const strike = market.strike && !sideLine ? ` ${market.strike}` : "";
  const periodLabel = formatPeriodLabel(market.period);
  const period = periodLabel ? ` · ${periodLabel}` : "";

  return `${base}${strike}${period}`;
}

const periodTokens: Record<string, string> = {
  FIRST_HALF: "1st half",
  SECOND_HALF: "2nd half",
  FIRST_QUARTER: "1st quarter",
  SECOND_QUARTER: "2nd quarter",
  THIRD_QUARTER: "3rd quarter",
  FOURTH_QUARTER: "4th quarter",
  FIRST_PERIOD: "1st period",
  SECOND_PERIOD: "2nd period",
  THIRD_PERIOD: "3rd period",
  FIRST_SET: "1st set",
  SECOND_SET: "2nd set"
};

/** Backend period tokens are enums (FULL_GAME); render them as readable copy. */
export function formatPeriodLabel(period: string | null | undefined) {
  if (!period) {
    return "";
  }

  const token = period.toUpperCase();

  // "full game" is the default and adds noise to every row.
  if (token === "FULL" || token === "FULL_GAME" || token === "GAME") {
    return "";
  }

  if (periodTokens[token]) {
    return periodTokens[token];
  }

  return token
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

/**
 * The spread line from the selected side's point of view: HOME holds the stored
 * (home-anchored) strike and AWAY its negation. `null` for anything but a HOME/AWAY spread.
 */
export function spreadSideLine(
  market: Pick<MarketDto, "market_type" | "strike"> | null | undefined,
  selection?: string | null
) {
  if (market?.market_type !== "SPREAD" || market.strike === null || market.strike === undefined) {
    return null;
  }
  const strike = Number(market.strike);
  const side = (selection ?? "").toUpperCase();
  if (!Number.isFinite(strike) || (side !== "HOME" && side !== "AWAY")) {
    return null;
  }
  return side === "HOME" ? strike : -strike;
}

export function formatSignedLine(line: number) {
  const value = Object.is(line, -0) ? 0 : line;
  return value > 0 ? `+${value}` : `${value}`;
}

export function formatSelectionLabel(
  selection: string,
  market?: MarketDto | null,
  event?: { home_participant?: string; away_participant?: string } | null
) {
  const normalized = (selection ?? "").toUpperCase();

  if (normalized === "YES" || normalized === "NO") {
    return normalized;
  }

  // Soccer result contracts: NO on one outcome pays on either of the other two.
  const home = event?.home_participant || "Home";
  const away = event?.away_participant || "Away";
  if (normalized === "DRAW") return "Draw";
  if (normalized === "NOT_HOME") return `${away} or draw`;
  if (normalized === "NOT_AWAY") return `${home} or draw`;
  if (normalized === "NOT_DRAW") return "No draw (either team wins)";

  const line = spreadSideLine(market, normalized);
  if (line !== null) {
    const team = normalized === "HOME" ? event?.home_participant : event?.away_participant;
    return `${team || selection} ${formatSignedLine(line)}`;
  }

  if (market?.market_type === "MONEY" && (normalized === "HOME" || normalized === "AWAY")) {
    return (normalized === "HOME" ? event?.home_participant : event?.away_participant) || selection;
  }

  if (market?.market_type === "TOTAL" && market.strike) {
    return `${selection.toUpperCase() === "OVER" ? "Over" : "Under"} ${market.strike}`;
  }

  return selection || "not provided";
}

const opportunityStatusCopy: Record<
  OpportunityStatus,
  { label: string; tone: OpportunityView["statusTone"] }
> = {
  active: { label: "Active", tone: "live" },
  expired: { label: "Expired", tone: "idle" },
  event_started: { label: "Event started", tone: "upcoming" },
  settled: { label: "Settled", tone: "idle" },
  invalidated: { label: "Invalidated", tone: "error" }
};

const tradeStatusCopy: Record<DemoTradeStatus, { label: string; tone: TradeView["statusTone"] }> = {
  open: { label: "Open", tone: "live" },
  won: { label: "Won", tone: "live" },
  lost: { label: "Lost", tone: "error" },
  push: { label: "Push", tone: "idle" },
  void: { label: "Void", tone: "idle" },
  closed: { label: "Closed", tone: "upcoming" }
};

/** Shown instead of a fair value, edge or EV computed from a placeholder (no usable Pinnacle
 * price: the backend then stores a 0.5 fair, which made longshots look like +30¢ edges). */
export const NO_FAIR = "—";

export function toObservationView(dto: ObservationDto, zone: string = DEFAULT_ZONE): ObservationView {
  const fairValid = dto.allowances?.fair_valid !== false;
  return {
    id: dto.observation_id,
    observedAtEt: formatEtDateTime(dto.observed_at, zone),
    observedAtIso: dto.observed_at,
    source: dto.source,
    fairValid,
    marketPricePercent: formatPercentFromDecimal(dto.market_price),
    fairProbabilityPercent: fairValid ? formatPercentFromDecimal(dto.fair_probability) : NO_FAIR,
    edgePoints: fairValid ? formatEdgePoints(dto.probability_edge) : NO_FAIR,
    expectedReturnPercent: fairValid ? formatSignedPercentFromDecimal(dto.expected_return) : NO_FAIR,
    quoteAge: formatQuoteAge(dto.quote_age_seconds),
    bookStateLabel: dto.book_state ?? "unknown",
    liquidityLabel: formatLiquidity(dto.available_liquidity)
  };
}

const observationDecisionCopy: Record<string, string> = {
  NO_TRADE: "No trade",
  TRADE_CANDIDATE: "Trade candidate",
  DIAGNOSTIC_ONLY: "Diagnostic only"
};

const researchDecisionCopy: Record<string, string> = {
  NO_RESEARCH_CANDIDATE: "No research candidate",
  CONDITIONAL_RESEARCH_CANDIDATE: "Conditional research candidate",
  NOT_ENABLED: "Research disabled"
};

export function toObservationListItemView(dto: ObservationListItemDto, zone: string = DEFAULT_ZONE): ObservationListItemView {
  return {
    ...toObservationView(dto, zone),
    eventName: dto.event.display_name,
    league: dto.event.league,
    marketLabel: formatMarketLabel(dto.market, dto.selection),
    selectionLabel: formatSelectionLabel(dto.selection, dto.market, dto.event),
    decisionLabel: dto.decision ? observationDecisionCopy[dto.decision] ?? dto.decision : "not provided",
    researchDecisionLabel: dto.research_decision
      ? researchDecisionCopy[dto.research_decision] ?? dto.research_decision
      : "not provided",
    environment: dto.data_environment,
    scopeLabel: dto.opportunity_id ? "Opportunity" : "Census",
    rawEdgePoints: dto.allowances?.fair_valid === false ? NO_FAIR : formatEdgePoints(dto.raw_edge),
    bookLabel: bookLabel(dto.market?.venue)
  };
}

export function toOpportunityView(dto: OpportunityDto, zone: string = DEFAULT_ZONE): OpportunityView {
  const latest = dto.latest_observation ?? null;
  const observations = (dto.observations ?? []).map((item) => toObservationView(item, zone));
  const status = opportunityStatusCopy[dto.status] ?? {
    label: dto.status,
    tone: "idle" as const
  };
  // The backend serves a display-ready selection_label; the heuristic is only a fallback
  // for fixtures or older payloads.
  const selectionLabel = dto.selection_label ?? formatSelectionLabel(dto.selection, dto.market, dto.event);

  return {
    bookLabel: bookLabel(dto.market?.venue),
    id: dto.opportunity_id,
    referenceValid: latest?.allowances?.fair_valid !== false,
    eventName: dto.event?.display_name ?? `Event ${dto.event?.event_id ?? dto.event_id ?? "unknown"}`,
    sport: dto.event?.sport ?? "unknown",
    league: dto.event?.league ?? "unknown",
    startsAtEt: formatEtDateTime(dto.event?.scheduled_start, zone),
    marketLabel: formatMarketLabel(dto.market, dto.selection),
    selectionLabel,
    marketPricePercent: formatPercentFromDecimal(latest?.market_price),
    fairProbabilityPercent: formatPercentFromDecimal(latest?.fair_probability),
    edgePoints: formatEdgePoints(latest?.probability_edge),
    expectedReturnPercent: formatSignedPercentFromDecimal(latest?.expected_return),
    expectedReturnCents: formatCents(latest?.expected_return, { signed: true, digits: 2 }),
    marketPriceCents: formatCents(latest?.market_price, { digits: 0 }),
    fairProbabilityCents: formatCents(latest?.fair_probability, { digits: 1 }),
    edgeCents: formatCents(latest?.probability_edge, { signed: true, digits: 1 }),
    expectedReturn: latest?.expected_return ?? null,
    edgeDecimal: latest?.probability_edge ?? null,
    bestExpectedReturnPercent: formatSignedPercentFromDecimal(dto.best_expected_return ?? null),
    bestEdgePoints: formatEdgePoints(dto.best_probability_edge ?? null),
    bestObservedAtEt: formatEtDateTime(dto.best_observed_at ?? null, zone),
    detectedAtEt: formatEtDateTime(dto.last_detected_at, zone),
    quoteObservedAtEt: formatEtDateTime(latest?.observed_at, zone),
    quoteSource: latest?.source ?? "Source not recorded",
    lastDetectedAtIso: dto.last_detected_at,
    status: dto.status,
    statusLabel: status.label,
    statusTone: status.tone,
    modelLabel: `${dto.model_id} v${dto.model_version}`,
    quoteAge: formatQuoteAge(latest?.quote_age_seconds),
    observationCount: dto.observation_count ?? dto.observations?.length ?? (latest ? 1 : 0),
    tradeCount: dto.trade_count ?? 0,
    statusReason: dto.status_reason ?? null,
    observations,
    environment: dto.data_environment,
    environmentLabel: formatEnvironment(dto.data_environment)
  };
}

/** A trade priced from a Pinnacle line that had been withdrawn: not evidence about the strategy. */
export const MAKER_STRATEGY_ID = "ssd-paper-maker";

const STRATEGY_LABEL: Record<string, string> = {
  "ssd-paper-ev": "Taker (buys at the ask)",
  [MAKER_STRATEGY_ID]: "Maker (resting bids, retired)",
  ...Object.fromEntries(
    Object.entries(RESEARCH_STRATEGY_LABELS).map(([id, label]) => [id, `Research: ${label}`])
  )
};

export const WITHDRAWN_LINE_LABEL = "Withdrawn line";
/** A retired-maker fill on a bid no fresh Pinnacle price had confirmed for over 120 s. */
export const STALE_FILL_LABEL = "Stale-reference fill";

export function formatLineSource(value: string | null | undefined) {
  if (value === "main") return "Main line";
  if (value === "alternate") return "Alternate line";
  return "Not recorded";
}

export function toTradeView(dto: DemoTradeDto, zone: string = DEFAULT_ZONE): TradeView {
  const expectedPnl =
    dto.entry_expected_return === null || dto.entry_expected_return === undefined
      ? null
      : dto.quantity * dto.entry_expected_return;
  const status = tradeStatusCopy[dto.status] ?? { label: dto.status, tone: "idle" as const };
  const settlementStatus = dto.settlement_status ?? (dto.status === "open" ? "pending" : "resolved");
  const settlementStatusLabel =
    settlementStatus === "resolved"
      ? "Resolved"
      : settlementStatus === "unresolved"
        ? "Unresolved"
        : "Pending";
  const executionAssumptionLabel =
    dto.execution_assumption === "assumed_taker_fill_at_observed_ask"
      ? "Assumed taker fill at observed ask"
      : dto.execution_assumption === "simulated_maker_fill_print_through_bid"
        ? "Simulated resting bid, filled when a trade printed below it"
        : dto.execution_assumption ?? "Legacy demo entry (assumption not recorded)";
  const settlementLabel =
    settlementStatus === "unresolved"
      ? "unresolved — no authoritative result"
      : dto.settlement_price === null
        ? "pending"
        : dto.settlement_price === 1
          ? "settled 1 (won)"
          : dto.settlement_price === 0
            ? "settled 0 (lost)"
            : dto.settlement_price.toFixed(4);

  return {
    bookLabel: bookLabel(dto.venue ?? dto.market?.venue),
    isBestVenue: dto.strategy_id === BEST_STRATEGY_ID,
    alternatives: otherBooks(dto).map((alt) => toAlternativeView(alt, dto)),
    id: dto.demo_trade_id,
    strategyLabel: `${dto.strategy_id} v${dto.strategy_version}`,
    strategyKind:
      dto.strategy_id === MAKER_STRATEGY_ID
        ? "Maker"
        : dto.strategy_id === BEST_STRATEGY_ID
          ? "Best venue"
          : isResearchStrategy(dto.strategy_id)
            ? "Research"
            : "Taker",
    eventName: dto.event?.display_name ?? `Event ${dto.event?.event_id ?? dto.event_id ?? "unknown"}`,
    sport: dto.event?.sport ?? "unknown",
    league: dto.event?.league ?? "unknown",
    marketLabel: formatMarketLabel(dto.market, dto.selection),
    selectionLabel: dto.selection_label ?? formatSelectionLabel(dto.selection, dto.market, dto.event),
    status: dto.status,
    statusLabel: status.label,
    statusTone: status.tone,
    stakeLabel: formatCurrency(dto.stake),
    entryPricePercent: formatPercentFromDecimal(dto.entry_price, 1),
    entryExpectedReturnPercent: formatSignedPercentFromDecimal(dto.entry_expected_return),
    settlementLabel,
    payoutLabel: formatCurrency(dto.payout),
    grossPnlLabel: formatCurrency(dto.gross_pnl, { signed: true }),
    netPnlLabel: formatCurrency(dto.net_pnl, { signed: true }),
    netPnlValue: dto.net_pnl ?? 0,
    returnPercentLabel: formatSignedPercentFromDecimal(dto.return_fraction),
    openedAtEt: formatEtDateTime(dto.opened_at, zone),
    closedAtEt: dto.closed_at ? formatEtDateTime(dto.closed_at, zone) : null,
    entrySourceLabel: dto.entry_source ?? "Source not recorded",
    entryObservedAtEt: formatEtDateTime(dto.entry_observed_at ?? dto.opened_at, zone),
    entryQuoteAge: formatQuoteAge(dto.entry_quote_age_seconds),
    entryLiquidityLabel: formatLiquidity(dto.entry_available_liquidity),
    entryFeesLabel:
      dto.entry_fees_total === null || dto.entry_fees_total === undefined
        ? "Fee total not recorded"
        : `${formatCurrency(dto.entry_fees_total)} total`,
    executionAssumptionLabel,
    settlementStatus,
    settlementStatusLabel,
    settlementSourceLabel: dto.settlement_source ?? "Settlement source not recorded",
    settlementObservedAtEt: formatEtDateTime(dto.settlement_observed_at ?? dto.closed_at, zone),
    settlementNote: dto.settlement_note ?? null,
    isSimulated: dto.is_simulated,
    environment: dto.data_environment,
    environmentLabel: formatEnvironment(dto.data_environment),
    lineSourceLabel:
      dto.entry_audit === "withdrawn_reference_line"
        ? WITHDRAWN_LINE_LABEL
        : dto.entry_audit === "stale_reference_fill"
          ? STALE_FILL_LABEL
          : formatLineSource(dto.entry_line_source),
    entryAskLabel: formatCents(dto.entry_price, { digits: 0 }),
    quantityLabel: dto.quantity.toLocaleString("en-US", { maximumFractionDigits: 2 }),
    feePerContractLabel: formatCents(dto.entry_fee_per_contract, { digits: 2 }),
    evPerContractLabel: formatCents(dto.entry_expected_return, { signed: true, digits: 2 }),
    evPerContractValue: dto.entry_expected_return ?? null,
    expectedPnlLabel: expectedPnl === null ? "—" : formatCurrency(expectedPnl, { signed: true }),
    expectedPnlValue: expectedPnl,
    startsAtEt: formatEtDateTime(dto.event?.scheduled_start, zone),
    startsAtIso: dto.event?.scheduled_start ?? null,
    openedAtIso: dto.opened_at,
    closedAtIso: dto.closed_at ?? null
  };
}

type BreakdownRow = Omit<LineSourcePerformanceDto, "line_source">;

function toBreakdownRow(label: string, row: BreakdownRow): LeaguePerformanceView {
  return {
    sport: "",
    league: label,
    totalTrades: row.total_trades,
    openTrades: row.open_trades,
    closedTrades: row.closed_trades,
    wins: row.wins,
    losses: row.losses,
    pushes: row.pushes,
    voids: row.voids,
    totalStakeLabel: formatCurrency(row.total_staked),
    realizedNetPnlLabel: formatCurrency(row.realized_net_pnl, { signed: true }),
    realizedNetPnlValue: row.realized_net_pnl,
    returnPercentLabel: formatSignedPercentFromDecimal(row.realized_return_fraction)
  };
}

const ENTRY_AUDIT_LABEL: Record<string, string> = {
  clean: "Valid reference",
  withdrawn_reference_line: "Withdrawn line (invalid)",
  stale_reference_fill: "Stale-reference fill (invalid)",
  // Backend nfr.services.trade_integrity (owner, 2026-12-08): flagged trades count nowhere.
  wrong_game_mapping: "Wrong game matched (invalid)",
  entered_after_start: "Entered after the start (invalid)",
  stale_reference_quote: "Pinnacle quote over 120 s (invalid)",
  implausible_entry_price: "Implausible price (invalid)",
  settlement_inconsistent: "Settlement inconsistent (invalid)"
};

export function toPerformanceView(
  summary: PerformanceSummaryDto,
  series: PerformancePointDto[],
  zone: string = DEFAULT_ZONE
): PerformanceView {
  const settledTrades = summary.closed_trades;

  return {
    totalNetPnlLabel: formatCurrency(summary.realized_net_pnl, { signed: true }),
    totalNetPnlValue: summary.realized_net_pnl,
    totalStakeLabel: formatCurrency(summary.total_staked),
    returnPercentLabel: formatSignedPercentFromDecimal(summary.realized_return_fraction),
    openTrades: summary.open_trades,
    won: summary.wins,
    lost: summary.losses,
    push: summary.pushes,
    void: summary.voids,
    settledTrades,
    windowLabel: `${formatEtDateLong(summary.since, zone)} → ${formatEtDateLong(summary.until, zone)}`,
    series: series.map((item) => toPerformancePointView(item, zone)),
    openStakedLabel: formatCurrency(summary.open_staked ?? 0),
    openExpectedPnlLabel: formatOptionalCurrency(summary.open_expected_net_pnl),
    openExpectedPnlValue: summary.open_expected_net_pnl ?? null,
    settledExpectedPnlLabel: formatOptionalCurrency(summary.settled_expected_net_pnl),
    settledExpectedPnlValue: summary.settled_expected_net_pnl ?? null,
    breakdownByEntryAudit: (summary.breakdown_by_entry_audit ?? []).map((row) =>
      toBreakdownRow(ENTRY_AUDIT_LABEL[row.entry_audit] ?? row.entry_audit, row)
    ),
    breakdownByStrategy: (summary.breakdown_by_strategy ?? []).map((row) =>
      toBreakdownRow(STRATEGY_LABEL[row.strategy_id] ?? row.strategy_id, row)
    ),
    breakdownByStrategyVersion: (summary.breakdown_by_strategy_version ?? []).map((row) =>
      toBreakdownRow(`v${row.strategy_version}`, row)
    ),
    breakdownByLineSource: (summary.breakdown_by_line_source ?? []).map((row) => ({
      sport: "",
      league: formatLineSource(row.line_source),
      totalTrades: row.total_trades,
      openTrades: row.open_trades,
      closedTrades: row.closed_trades,
      wins: row.wins,
      losses: row.losses,
      pushes: row.pushes,
      voids: row.voids,
      totalStakeLabel: formatCurrency(row.total_staked),
      realizedNetPnlLabel: formatCurrency(row.realized_net_pnl, { signed: true }),
      realizedNetPnlValue: row.realized_net_pnl,
      returnPercentLabel: formatSignedPercentFromDecimal(row.realized_return_fraction)
    })),
    breakdownByLeague: (summary.breakdown_by_league ?? []).map((row) => ({
      sport: row.sport,
      league: row.league,
      totalTrades: row.total_trades,
      openTrades: row.open_trades,
      closedTrades: row.closed_trades,
      wins: row.wins,
      losses: row.losses,
      pushes: row.pushes,
      voids: row.voids,
      totalStakeLabel: formatCurrency(row.total_staked),
      realizedNetPnlLabel: formatCurrency(row.realized_net_pnl, { signed: true }),
      realizedNetPnlValue: row.realized_net_pnl,
      returnPercentLabel: formatSignedPercentFromDecimal(row.realized_return_fraction)
    }))
  };
}

export function toPerformancePointView(dto: PerformancePointDto, zone: string = DEFAULT_ZONE): PerformancePointView {
  return {
    label: formatEtDate(dto.bucket_start, zone),
    bucketStartEt: formatEtDate(dto.bucket_start, zone),
    netPnlValue: dto.incremental_net_pnl,
    cumulativeValue: dto.cumulative_realized_net_pnl,
    cumulativeLabel: formatCurrency(dto.cumulative_realized_net_pnl, { signed: true }),
    tradesClosed: dto.trades_closed
  };
}

export function toHealthView(dto: HealthDto, zone: string = DEFAULT_ZONE): HealthView {
  const environmentLabel: Record<string, string> = {
    live: "Live data",
    synthetic: "Synthetic seed data",
    mixed: "Store contains live + synthetic",
    none: "No data ingested yet"
  };

  return {
    statusLabel: dto.status,
    schemaVersion: dto.schema_version,
    environment: dto.data_environment,
    environmentLabel: environmentLabel[dto.data_environment] ?? dto.data_environment,
    lastIngest: Object.entries(dto.last_ingest_at ?? {})
      .map(([source, at]) => ({ source, atEt: formatEtDateTime(at, zone) }))
      .sort((left, right) => left.source.localeCompare(right.source))
  };
}

function describeRunnerStatus(status: string) {
  const labels: Record<string, string> = {
    never_started: "Never started",
    idle: "Idle",
    running: "Running",
    stopping: "Stopping",
    stopped: "Stopped",
    completed: "Run completed",
    waiting_budget: "Waiting for next budget window",
    waiting_interval: "Waiting for next scan",
    budget_exhausted: "Budget exhausted"
  };
  return labels[status] ?? status;
}

export function toMonitoringView(dto: MonitoringDto, zone: string = DEFAULT_ZONE): MonitoringView {
  const budgetRows: BudgetRowView[] = Object.entries(dto.runner.budget.limits).map(
    ([provider, limit]) => {
      const spent = dto.runner.budget.spent[provider] ?? 0;
      return {
        provider,
        spent,
        limit,
        remaining: dto.runner.budget.remaining[provider] ?? Math.max(0, limit - spent),
        usedPercent: limit > 0 ? Math.round((spent / limit) * 1000) / 10 : 0
      };
    }
  );

  const realized = Number(dto.prospective.realized_net_pnl);
  const prospectiveInUse = dto.prospective.in_use ?? dto.prospective.decisions > 0;
  const drawdown = Number(dto.prospective.max_drawdown);
  const age = dto.runner.heartbeat_age_seconds;
  const degraded =
    dto.runner.stale ||
    dto.runner.status === "budget_exhausted" ||
    dto.runner.consecutive_failures > 0;
  const coverage = dto.paper_coverage;

  return {
    status: dto.runner.status,
    statusLabel: describeRunnerStatus(dto.runner.status),
    statusTone: degraded ? "negative" : dto.runner.status === "running" ? "positive" : "neutral",
    stale: dto.runner.stale,
    heartbeatLabel: age === null ? "no heartbeat yet" : `${Math.round(age)}s old`,
    lastSuccessLabel: dto.runner.last_success_at ? formatEtDateTime(dto.runner.last_success_at, zone) : "never",
    lastFailureAtLabel: dto.runner.last_failure_at
      ? formatEtDateTime(dto.runner.last_failure_at, zone)
      : null,
    lastFailure: dto.runner.last_failure ?? null,
    cyclesLabel: `${dto.runner.cycles_completed} completed / ${dto.runner.cycles_failed} failed`,
    budgetRows,
    budgetWindowLabel: dto.runner.budget.next_window_at
      ? `Resets ${formatEtDateTime(dto.runner.budget.next_window_at, zone)}`
      : "Reset time not reported",
    budgetRolloversLabel: String(dto.runner.budget.rollovers ?? 0),
    prospectiveDecisions: dto.prospective.recent_decisions.map((item) => toProspectiveDecisionView(item, zone)),
    prospectiveInUse,
    // An empty ledger shows no rows: its zeros are not a P&L figure (bug hunt M11).
    paperRows: !prospectiveInUse ? [] : [
      { label: "Decisions", value: String(dto.prospective.decisions), tone: "neutral" },
      { label: "Rejected", value: String(dto.prospective.rejected), tone: "neutral" },
      { label: "Open paper positions", value: String(dto.prospective.open), tone: "neutral" },
      { label: "Settled", value: String(dto.prospective.settled), tone: "neutral" },
      {
        label: "Uncertain fills",
        value: String(dto.prospective.uncertain_fills),
        tone: dto.prospective.uncertain_fills > 0 ? "negative" : "neutral"
      },
      {
        label: "Realized paper net P&L",
        value: formatCurrency(realized, { signed: true }),
        tone: realized >= 0 ? "positive" : "negative"
      },
      {
        label: "Max drawdown",
        value: formatCurrency(drawdown),
        tone: drawdown > 0 ? "negative" : "neutral"
      }
    ],
    generatedAtLabel: formatEtDateTime(dto.generated_at, zone),
    coverageGeneratedAtLabel: formatEtDateTime(coverage?.generated_at, zone),
    coverageRows: (coverage?.leagues ?? []).map((row) => ({
      sport: row.sport,
      league: row.league,
      events: row.events,
      observations: row.observations,
      freshEligibleMarkets: row.fresh_eligible_markets,
      positiveNetEvCandidates: row.positive_net_ev_candidates,
      paperEntries: row.paper_entries,
      rejectionSummary:
        row.rejection_reasons.length > 0
          ? row.rejection_reasons
              .slice(0, 3)
              .map((reason) => `${reason.count}× ${reason.reason}`)
              .join("; ")
          : "none recorded",
      settlementCoverageLabel: row.settlement_coverage.replaceAll("_", " "),
      coverageGap: row.coverage_gap
    })),
    unsupportedCoverage: (coverage?.unsupported ?? []).map(
      (row) => `${row.sport}${row.league ? ` · ${row.league}` : ""}: ${row.reason}`
    )
  };
}

export function toProspectiveDecisionView(dto: ProspectiveDecisionDto, zone: string = DEFAULT_ZONE): ProspectiveDecisionView {
  return {
    id: dto.decision_key,
    decidedAtLabel: formatEtDateTime(dto.decided_at, zone),
    decisionLabel: dto.decision === "qualified" ? "Qualified" : "Rejected",
    reason: dto.reason,
    expectedValueLabel: formatSignedPercentFromDecimal(Number(dto.expected_value_per_contract)),
    executionLabel: dto.assumed_execution
  };
}

export interface OpportunityFilters {
  sport: string | "ALL";
  league: string | "ALL";
  /** null means "no threshold" — the backend can return cost-negative rows that are still useful. */
  minExpectedReturn: number | null;
  status: OpportunityStatus | "ALL";
}

export const defaultOpportunityFilters: OpportunityFilters = {
  sport: "ALL",
  league: "ALL",
  minExpectedReturn: null,
  status: "ALL"
};

export function filterOpportunities(views: OpportunityView[], filters: OpportunityFilters) {
  return views.filter((view) => {
    if (filters.sport !== "ALL" && view.sport !== filters.sport) {
      return false;
    }

    if (filters.league !== "ALL" && view.league !== filters.league) {
      return false;
    }

    if (filters.status !== "ALL" && view.status !== filters.status) {
      return false;
    }

    if (filters.minExpectedReturn === null) {
      return true;
    }

    if (view.expectedReturn === null) {
      return false;
    }

    return view.expectedReturn >= filters.minExpectedReturn;
  });
}

export function countPositiveExpectedReturns(views: OpportunityView[]) {
  // Only rows with a current reference: a stale fair value is not an opportunity.
  return views.filter(
    (view) => view.referenceValid && view.expectedReturn !== null && view.expectedReturn > 0
  ).length;
}

export type OpportunitySortKey =
  | "expectedReturn"
  | "edge"
  | "detected"
  | "event"
  | "market"
  | "selection"
  | "ask"
  | "fair"
  | "status"
  | "book";

export function sortOpportunities(
  views: OpportunityView[],
  key: OpportunitySortKey,
  direction: "asc" | "desc"
) {
  const factor = direction === "asc" ? 1 : -1;

  return [...views].sort((left, right) => {
    switch (key) {
      case "edge":
        return ((left.edgeDecimal ?? -1) - (right.edgeDecimal ?? -1)) * factor;
      case "detected":
        return (
          (new Date(left.lastDetectedAtIso).getTime() - new Date(right.lastDetectedAtIso).getTime()) *
          factor
        );
      case "event":
        return left.eventName.localeCompare(right.eventName) * factor;
      case "market":
        return compareSortValues(left.marketLabel, right.marketLabel, direction);
      case "selection":
        return compareSortValues(left.selectionLabel, right.selectionLabel, direction);
      case "ask":
        return compareSortValues(left.marketPriceCents, right.marketPriceCents, direction);
      case "fair":
        return compareSortValues(left.fairProbabilityCents, right.fairProbabilityCents, direction);
      case "status":
        return compareSortValues(left.statusLabel, right.statusLabel, direction);
      case "book":
        return compareSortValues(left.bookLabel, right.bookLabel, direction);
      default:
        // Rows with a stale reference always sort below current ones.
        if (left.referenceValid !== right.referenceValid) {
          return left.referenceValid ? -1 : 1;
        }
        return ((left.expectedReturn ?? -1) - (right.expectedReturn ?? -1)) * factor;
    }
  });
}

export function sortTrades(views: TradeView[], direction: "asc" | "desc" = "desc") {
  const factor = direction === "asc" ? 1 : -1;

  return [...views].sort((left, right) => {
    const leftDate = new Date(left.closedAtIso ?? left.openedAtIso).getTime();
    const rightDate = new Date(right.closedAtIso ?? right.openedAtIso).getTime();

    if (Number.isNaN(leftDate) || Number.isNaN(rightDate)) {
      return left.id.localeCompare(right.id) * factor;
    }

    return (leftDate - rightDate) * factor;
  });
}

/** The backend's `observation_count` is authoritative; this only words it for display. */
export function formatObservationCount(count: number) {
  return `${count} observation${count === 1 ? "" : "s"}`;
}

/**
 * Copy for an expanded row whose observation history came back empty.
 *
 * An empty list is ambiguous on its own: the synthetic fixture payload only carries the
 * canonical example opportunity's timeline, while the live API returns exactly what is stored.
 * The proxy envelope reports its `source`, so the UI can name the real reason instead of
 * claiming the opportunity has no observations.
 */
export function describeMissingObservationHistory(input: {
  observationCount: number;
  source: ResearchDataSource | null;
  error?: string | null;
}) {
  if (input.error) {
    return `Observation history is unavailable: ${input.error}.`;
  }

  return "No observation rows were returned for this record.";
}

const CLOSING_LINE_STATUS_LABELS: Record<ClosingLineStatus, string> = {
  closed: "Closed",
  awaiting_close: "Awaiting close",
  censored: "No near-start close"
};

function toneOf(value: number | null | undefined): "positive" | "negative" | "neutral" {
  if (value === null || value === undefined || Number.isNaN(value) || value === 0) {
    return "neutral";
  }

  return value > 0 ? "positive" : "negative";
}

/** Contract price or per-contract amount in cents, e.g. 0.41 → "41.0¢". */
export function formatCents(
  value: number | null | undefined,
  options?: { signed?: boolean; digits?: number }
) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }

  const cents = value * 100;
  const sign = options?.signed && cents > 0 ? "+" : cents < 0 ? "-" : "";

  return `${sign}${Math.abs(cents).toFixed(options?.digits ?? 1)}¢`;
}

function formatOptionalCurrency(value: number | null | undefined) {
  return value === null || value === undefined ? "—" : formatCurrency(value, { signed: true });
}

export function toClosingLineItemView(dto: ClosingLineItemDto, zone: string = DEFAULT_ZONE): ClosingLineItemView {
  // Spread strikes are home-anchored: show the selected side's own line (bug hunt H10).
  const sideLine =
    dto.market_type === "SPREAD" && dto.strike !== null && dto.strike !== undefined
      ? spreadSideLine({ market_type: "SPREAD", strike: String(dto.strike) }, dto.selection)
      : null;
  const line =
    sideLine !== null
      ? ` ${formatSignedLine(sideLine)}`
      : dto.strike === null || dto.strike === undefined
        ? ""
        : ` ${dto.strike}`;

  return {
    id: `${dto.opportunity_id}:${dto.entry_observation_id}`,
    eventName: dto.event_name,
    league: dto.league,
    marketLabel: `${dto.market_type}${line} · ${dto.selection}`,
    startLabel: formatEtDateTime(dto.scheduled_start, zone),
    status: dto.status,
    statusLabel: CLOSING_LINE_STATUS_LABELS[dto.status] ?? dto.status,
    entryAskLabel: formatCents(dto.entry_ask),
    entryFeeLabel: formatCents(dto.entry_fee_per_contract),
    entryRawEdgeLabel: formatCents(dto.entry_raw_edge, { signed: true }),
    closeFairLabel: formatCents(dto.close_fair_probability),
    netClvLabel: formatCents(dto.net_clv, { signed: true }),
    netClvTone: toneOf(dto.net_clv),
    lineSourceLabel: formatLineSource(dto.line_source)
  };
}

const TRADE_AUDIT_LABEL: Record<string, string> = {
  clean: "Valid reference",
  withdrawn_reference_line: "Withdrawn line (invalid)",
  stale_reference_fill: "Stale-reference fill (invalid)",
  // Backend nfr.services.trade_integrity (owner, 2026-12-08): flagged trades count nowhere.
  wrong_game_mapping: "Wrong game matched (invalid)",
  entered_after_start: "Entered after the start (invalid)",
  stale_reference_quote: "Pinnacle quote over 120 s (invalid)",
  implausible_entry_price: "Implausible price (invalid)",
  settlement_inconsistent: "Settlement inconsistent (invalid)"
};

function toTradeClosingLineRow(
  group: string,
  key: string,
  label: string,
  cohort: ClosingLineCohortDto
): TradeClosingLineRowView {
  const mean = cohort.mean_net_clv_by_event;
  const error = cohort.standard_error_by_event;
  return {
    key: `${group}:${key}`,
    group,
    label,
    trades: cohort.candidates,
    closedEvents: cohort.closed_events,
    awaiting: cohort.awaiting_close,
    meanLabel:
      mean === null || mean === undefined
        ? "—"
        : `${formatCents(mean, { signed: true, digits: 2 })}${
            error === null || error === undefined ? "" : ` ± ${formatCents(error, { digits: 2 })}`
          }`,
    fairMoveLabel:
      cohort.mean_fair_move === null || cohort.mean_fair_move === undefined
        ? "—"
        : formatCents(cohort.mean_fair_move, { signed: true, digits: 2 }),
    tone: cohort.sample_sufficient ? toneOf(mean) : "neutral"
  };
}

/** Rows for the paper-trade CLV table: overall, valid entries, then each split. */
// Edge at entry: expected profit per contract after fees (backend nfr.services.closing_line).
const ENTRY_EDGE_ORDER = ["<0.5c", "0.5-1c", ">=1c", "unknown"] as const;
const ENTRY_EDGE_LABEL: Record<string, string> = {
  "<0.5c": "Under 0.5¢",
  "0.5-1c": "0.5¢ to 1¢",
  ">=1c": "1¢ or more",
  unknown: "Not recorded"
};

export function toTradeClosingLineRows(dto: TradeClosingLineReportDto): TradeClosingLineRowView[] {
  return [
    toTradeClosingLineRow("All", "all", "All paper trades", dto.summary),
    toTradeClosingLineRow("All", "clean", "Valid entries only", dto.clean_summary),
    // Invalid bets are excluded from every figure (owner, 2026-12-08); shown here, apart.
    ...(dto.flagged_summary && dto.flagged_summary.candidates > 0
      ? [toTradeClosingLineRow("All", "flagged", "Excluded: invalid bets (not counted)", dto.flagged_summary)]
      : []),
    ...Object.entries(dto.by_strategy ?? {}).map(([key, cohort]) =>
      toTradeClosingLineRow("Strategy", key, STRATEGY_LABEL[key] ?? key, cohort)
    ),
    ...Object.entries(dto.by_strategy_version).map(([key, cohort]) =>
      toTradeClosingLineRow("Version", key, `v${key}`, cohort)
    ),
    ...Object.entries(dto.by_line_source).map(([key, cohort]) =>
      toTradeClosingLineRow("Reference line", key, formatLineSource(key), cohort)
    ),
    ...Object.entries(dto.by_venue ?? {}).map(([key, cohort]) =>
      toTradeClosingLineRow("Book", key, bookLabel(key), cohort)
    ),
    ...ENTRY_EDGE_ORDER.filter((key) => dto.by_entry_edge?.[key]).map((key) =>
      toTradeClosingLineRow("Edge at entry", key, ENTRY_EDGE_LABEL[key] ?? key, dto.by_entry_edge![key])
    ),
    ...Object.entries(dto.by_entry_audit).map(([key, cohort]) =>
      toTradeClosingLineRow("Entry", key, TRADE_AUDIT_LABEL[key] ?? key, cohort)
    ),
    // Research (owner, 2026-12-07; paper only): each strategy's own bets once it has any.
    ...Object.entries(dto.by_research_strategy ?? {})
      .filter(([, cohort]) => cohort.candidates > 0)
      .map(([key, cohort]) =>
        toTradeClosingLineRow("Research bets", key, RESEARCH_STRATEGY_LABELS[key] ?? key, cohort)
      ),
    // The same checks run on past valid bets at their entry: a lead to watch, not proof.
    ...Object.entries(dto.by_research_filter ?? {}).map(([key, cohort]) =>
      toTradeClosingLineRow(
        "Research re-cut of past bets",
        key,
        key === "baseline" ? "All checkable past bets" : (RESEARCH_STRATEGY_LABELS[key] ?? key),
        cohort
      )
    ),
    // Each strategy replayed scan by scan over the saved scans (owner, 2026-12-08: backfill).
    ...replayRows(dto.research_replay)
  ];
}

export const REPLAY_GROUP = "Research backfill (replayed scans)";

function replayRows(replay: ResearchReplayDto | null | undefined): TradeClosingLineRowView[] {
  if (!replay) return [];
  const check = replay.check_against_live_best;
  return Object.entries(replay.by_strategy).map(([key, summary]) => {
    const base =
      key === BEST_STRATEGY_ID
        ? `Best venue${check ? ` (same bet as real on ${check.same_bet} of ${check.live_events} games)` : ""}`
        : (RESEARCH_STRATEGY_LABELS[key] ?? key);
    // Lines that moved past the conversion range cannot be scored; mostly against the bet,
    // so the figure with them at their bound is shown beside it (backend CLV audit).
    const bounded = summary.mean_net_clv_by_event_with_bounds;
    const against = summary.censored_line_moved?.against ?? 0;
    const label =
      against > 0 && bounded !== null && bounded !== undefined
        ? `${base} · ${formatCents(bounded, { signed: true, digits: 2 })} with ${against} unscorable`
        : base;
    return toTradeClosingLineRow(REPLAY_GROUP, key, label, {
      candidates: summary.trades,
      awaiting_close: summary.awaiting_close,
      censored: summary.censored,
      closed: summary.closed,
      closed_events: summary.closed_events,
      mean_net_clv_by_event: summary.mean_net_clv_by_event,
      standard_error_by_event: summary.standard_error_by_event,
      mean_net_clv: null,
      median_net_clv: summary.median_net_clv,
      positive_share: summary.positive_share,
      mean_entry_raw_edge: null,
      mean_fair_move: summary.mean_fair_move,
      sample_sufficient: summary.sample_sufficient
    });
  });
}

export function toClosingLineView(dto: ClosingLineReportDto, zone: string = DEFAULT_ZONE): ClosingLineView {
  const summary = dto.summary;
  const mean = summary.mean_net_clv_by_event;
  const error = summary.standard_error_by_event;
  const meanLabel =
    mean === null || mean === undefined
      ? "No closed candidates yet"
      : `${formatCents(mean, { signed: true })}${
          error === null || error === undefined ? "" : ` ± ${formatCents(error)}`
        } per contract`;

  return {
    methodologyVersion: dto.methodology_version,
    generatedAtLabel: formatEtDateTime(dto.generated_at, zone),
    windowLabel: `Upcoming events and those that started in the last ${dto.lookback_days} days; a close must fall within ${dto.close_window_minutes} min of the start`,
    entryRule: dto.entry_rule,
    closeRule: dto.close_rule,
    counts: [
      { label: "Fee-clearing candidates", value: String(summary.candidates) },
      { label: "Awaiting close", value: String(summary.awaiting_close) },
      { label: "No near-start close", value: String(summary.censored) },
      { label: "Closed", value: String(summary.closed) },
      { label: "Closed events", value: String(summary.closed_events) }
    ],
    meanByEventLabel: meanLabel,
    meanByEventTone: summary.sample_sufficient ? toneOf(mean) : "neutral",
    positiveShareLabel:
      summary.positive_share === null || summary.positive_share === undefined
        ? "—"
        : formatPercentFromDecimal(summary.positive_share, 0),
    sampleSufficient: summary.sample_sufficient,
    sampleLabel: summary.sample_sufficient
      ? `${summary.closed_events} closed events (≥ ${dto.min_events_for_evidence} required)`
      : `Insufficient sample: ${summary.closed_events} of ${dto.min_events_for_evidence} closed events. Not evidence yet.`,
    byLineSource: Object.entries(dto.by_line_source ?? {}).map(([key, cohort]) => ({
      key,
      label: formatLineSource(key),
      candidates: cohort.candidates,
      closed: cohort.closed,
      closedEvents: cohort.closed_events,
      meanLabel:
        cohort.mean_net_clv_by_event === null || cohort.mean_net_clv_by_event === undefined
          ? "—"
          : formatCents(cohort.mean_net_clv_by_event, { signed: true, digits: 2 }),
      tone: cohort.sample_sufficient ? toneOf(cohort.mean_net_clv_by_event) : "neutral",
      sampleSufficient: cohort.sample_sufficient
    })),
    items: dto.items.map((item) => toClosingLineItemView(item, zone))
  };
}

/**
 * The realized-P&L KPI never presents an empty ledger or missing data as a result. Formatting
 * only; the value comes from the backend.
 */
/**
 * The least fresh of a page's data sources: a page whose KPIs come from a stale fetch must
 * not show a green "Live" because its main list loaded (bug hunt M8).
 */
export function worstSource(...sources: ResearchDataSource[]): ResearchDataSource {
  if (sources.includes("unavailable")) return "unavailable";
  if (sources.includes("stale")) return "stale";
  return "python-api";
}

export function toRealizedPnlKpi(input: {
  realizedNetPnl: number | null;
  closedTrades: number;
  source: ResearchDataSource;
}): { label: string; value: string; detail: string; tone: "positive" | "negative" | "warning" | "default" } {
  if (input.source === "unavailable" || input.realizedNetPnl === null) {
    return {
      label: "Realized P&L",
      value: "Unavailable",
      detail: "The research API did not respond.",
      tone: "warning"
    };
  }

  if (input.closedTrades === 0) {
    return {
      label: "Realized P&L",
      value: "None settled",
      detail: "No paper trade has settled yet.",
      tone: "default"
    };
  }

  if (input.source === "stale") {
    return {
      label: "Realized P&L",
      value: formatCurrency(input.realizedNetPnl, { signed: true }),
      detail: `Last value received; the research API is not responding (${input.closedTrades} settled).`,
      tone: "warning"
    };
  }

  return {
    label: "Realized P&L",
    value: formatCurrency(input.realizedNetPnl, { signed: true }),
    detail: `${input.closedTrades} settled paper trades. A short sample proves nothing.`,
    tone: input.realizedNetPnl >= 0 ? "positive" : "negative"
  };
}

function decimalOrNull(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

/**
 * The other books' candidates at entry: the same game on a different book (the chosen book's
 * own other lines are not alternatives). Same-line candidates first.
 */
function otherBooks(dto: DemoTradeDto): BestVenueCandidateDto[] {
  const venue = (dto.venue ?? dto.market?.venue ?? "kalshi").toLowerCase();
  return (dto.entry_alternatives ?? [])
    .filter((alt) => (alt.venue ?? "kalshi").toLowerCase() !== venue)
    .sort((a, b) => Number(!sameLine(a, dto)) - Number(!sameLine(b, dto)));
}

function sameLine(alt: BestVenueCandidateDto, dto: DemoTradeDto): boolean {
  const strike = (value: unknown) => (value === null || value === undefined || value === "" ? null : Number(value));
  return (
    (alt.market_type ?? "").toUpperCase() === (dto.market?.market_type ?? "").toUpperCase() &&
    strike(alt.strike) === strike(dto.market?.strike) &&
    (alt.side ?? "").toUpperCase() === (dto.selection ?? "").toUpperCase()
  );
}

const MARKET_SHORT: Record<string, string> = { MONEY: "ML", SPREAD: "Spread", TOTAL: "Total" };

/** Another book's candidate at entry, formatted (prices in cents per $1 contract). */
export function toAlternativeView(candidate: BestVenueCandidateDto, trade?: DemoTradeDto): BestVenueAlternativeView {
  const profit = decimalOrNull(candidate.expected_profit);
  const line =
    trade && !sameLine(candidate, trade)
      ? [MARKET_SHORT[(candidate.market_type ?? "").toUpperCase()] ?? candidate.market_type, candidate.strike, candidate.side]
          .filter(Boolean)
          .join(" ")
      : null;
  return {
    bookLabel: bookLabel(candidate.venue),
    lineLabel: line,
    qualified: Boolean(candidate.qualified),
    askLabel: formatCents(decimalOrNull(candidate.ask), { digits: 1 }),
    evPerContractLabel: formatCents(decimalOrNull(candidate.ev_per_contract), { signed: true, digits: 2 }),
    expectedProfitLabel: profit === null ? "—" : formatCurrency(profit, { signed: true }),
    reason: candidate.reason
  };
}

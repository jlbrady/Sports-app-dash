/**
 * Research-section types.
 *
 * The `*Dto` interfaces mirror the Python backend's read API (contract v1):
 * `novig-fair-value-research/docs/PERSISTENCE_AND_API_SPEC.md`.
 * The `*View` interfaces are frontend view models — components only ever see these.
 *
 * Contract rules the frontend must not violate:
 * - probabilities are decimals in [0,1] (`probability_edge: 0.034` = 3.4 percentage points);
 * - `expected_return` is net profit per $1 of payout after fees and allowances;
 * - `gross_pnl` / `net_pnl` / `payout` / `return_fraction` are backend-computed.
 */

export type DataEnvironment = "live" | "synthetic" | "mixed" | "none";
export type OpportunityStatus = "active" | "expired" | "event_started" | "settled" | "invalidated";
export type MarketType = "MONEY" | "SPREAD" | "TOTAL";
export type DemoTradeStatus = "open" | "won" | "lost" | "push" | "void" | "closed";

export interface ListEnvelope<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface EventDto {
  event_id: string;
  display_name: string;
  sport: string;
  league: string;
  home_participant: string;
  away_participant: string;
  scheduled_start: string;
  state: "scheduled" | "live" | "final" | "unknown";
}

export interface MarketDto {
  market_id: string;
  market_type: MarketType;
  period: string;
  strike: string | null;
  is_live: boolean;
  venue: string;
  venue_ticker: string | null;
  yes_side: string | null;
}

export interface ObservationDto {
  observation_id: string;
  market_id: string;
  selection: string;
  /** Null for census observations that never produced a positive edge. */
  opportunity_id: string | null;
  observed_at: string;
  ingested_at: string;
  source: string;
  market_price: number;
  market_odds_decimal?: number | null;
  market_implied_probability: number;
  fair_price: number | null;
  fair_probability: number | null;
  probability_edge: number | null;
  expected_return: number | null;
  raw_edge: number | null;
  net_edge: number | null;
  fee_per_contract: number | null;
  allowances?: Record<string, unknown>;
  evaluated_quantity?: number | null;
  decision: "NO_TRADE" | "TRADE_CANDIDATE" | "DIAGNOSTIC_ONLY" | null;
  research_decision:
    | "NO_RESEARCH_CANDIDATE"
    | "CONDITIONAL_RESEARCH_CANDIDATE"
    | "NOT_ENABLED"
    | null;
  settlement_basis?: string | null;
  quote_age_seconds: number | null;
  book_state: string | null;
  available_liquidity: number | null;
  data_environment: DataEnvironment;
}

export interface ObservationListItemDto extends ObservationDto {
  event: EventDto;
  market: MarketDto;
}

export interface OpportunityDto {
  opportunity_id: string;
  /** Not returned on opportunity rows; the ids live on the nested event/market summaries. */
  event_id?: string;
  market_id?: string;
  selection: string;
  /** Backend-computed display label (participant name, "Over 48.5", or "Chiefs -1.5"). */
  selection_label?: string | null;
  /** Spread line from the selected side's point of view (AWAY = -strike); null otherwise. */
  selection_line?: number | null;
  model_id: string;
  model_version: string;
  first_detected_at: string;
  last_detected_at: string;
  last_qualifying_at: string | null;
  status: OpportunityStatus;
  status_reason?: string | null;
  observation_count?: number;
  trade_count?: number;
  best_probability_edge?: number | null;
  best_expected_return?: number | null;
  best_observed_at?: string | null;
  data_environment: DataEnvironment;
  /** Contract request R-1: compact event/market summary on list rows. */
  event?: EventDto;
  market?: MarketDto;
  /** Contract request R-2: latest observation on active rows. */
  latest_observation?: ObservationDto | null;
  /** Optional UI enrichment; v1 list/detail responses do not embed history. */
  observations?: ObservationDto[];
}

export interface DemoTradeDto {
  /** Display-ready selection (backend >= 2026-11-16); older payloads omit it. */
  selection_label?: string | null;
  selection_line?: number | null;
  demo_trade_id: string;
  opportunity_id: string;
  event_id: string;
  market_id: string;
  selection: string;
  strategy_id: string;
  strategy_version: string;
  status: DemoTradeStatus;
  opened_at: string;
  closed_at: string | null;
  stake: number;
  quantity: number;
  entry_price: number;
  entry_fair_probability: number | null;
  entry_probability_edge: number | null;
  entry_expected_return: number | null;
  entry_fee_per_contract: number | null;
  settlement_price: number | null;
  payout: number | null;
  gross_pnl: number | null;
  net_pnl: number | null;
  return_fraction: number | null;
  is_simulated: boolean;
  data_environment: DataEnvironment;
  /** Additive paper-demo provenance. Older API/fixture payloads may omit these fields. */
  entry_source?: string | null;
  entry_observed_at?: string | null;
  entry_quote_age_seconds?: number | null;
  entry_available_liquidity?: number | null;
  entry_fees_total?: number | null;
  execution_assumption?: string | null;
  settlement_status?: "pending" | "resolved" | "unresolved";
  settlement_source?: string | null;
  settlement_observed_at?: string | null;
  settlement_note?: string | null;
  /** "main" | "alternate" Pinnacle reference line (strategy 2.0.0+); null for older trades. */
  entry_line_source?: string | null;
  /** Post-hoc data-quality flag, e.g. "withdrawn_reference_line"; null when clean. */
  entry_audit?: string | null;
  entry_observation_id?: string | null;
  event?: EventDto | null;
  market?: MarketDto | null;
  /** Best-venue strategy only (null on earlier trades): the book traded and the alternatives. */
  venue?: string | null;
  fee_basis?: string | null;
  venue_ref?: Record<string, unknown> | null;
  entry_alternatives?: BestVenueCandidateDto[] | null;
}

/** One book's candidate for the same game at the moment the best-venue strategy entered. */
export interface BestVenueCandidateDto {
  venue: string;
  qualified: boolean;
  reason: string;
  ask?: string | null;
  quantity?: string | null;
  stake?: string | null;
  fee_per_contract?: string | null;
  ev_per_contract?: string | null;
  expected_profit?: string | null;
  liquidity?: string | null;
  ticker?: string | null;
  side?: string | null;
  market_type?: string | null;
  strike?: string | null;
}

export interface BestVenueBookDto {
  entries: number;
  open: number;
  settled: number;
  net_pnl: string;
  contested_entries: number;
  mean_margin_over_next_best: string | null;
}

/** `GET /api/v1/paper/best/summary`: the $1 best-venue paper strategy by book. */
export interface BestVenueSummaryDto {
  strategy_id: string;
  strategy_version: string;
  environment: string;
  entries: number;
  by_venue: Record<string, BestVenueBookDto>;
}

export interface PerformanceSummaryDto {
  strategy_id?: string | null;
  environment?: "live" | "synthetic" | "all";
  since: string | null;
  until: string | null;
  total_trades: number;
  open_trades: number;
  closed_trades: number;
  wins: number;
  losses: number;
  pushes: number;
  voids: number;
  realized_gross_pnl: number;
  realized_net_pnl: number;
  realized_return_fraction: number;
  total_staked: number;
  total_payout: number;
  average_entry_expected_return?: number | null;
  average_entry_probability_edge?: number | null;
  first_opened_at?: string | null;
  last_closed_at?: string | null;
  breakdown_by_league?: LeaguePerformanceDto[];
  breakdown_by_line_source?: LineSourcePerformanceDto[];
  breakdown_by_entry_audit?: (Omit<LineSourcePerformanceDto, "line_source"> & { entry_audit: string })[];
  breakdown_by_strategy?: (Omit<LineSourcePerformanceDto, "line_source"> & { strategy_id: string })[];
  breakdown_by_strategy_version?: (Omit<LineSourcePerformanceDto, "line_source"> & {
    strategy_version: string;
  })[];
  /** Estimates (quantity × entry EV per contract), never realized results. */
  open_staked?: number;
  open_expected_net_pnl?: number | null;
  settled_expected_net_pnl?: number | null;
}

export interface LineSourcePerformanceDto {
  line_source: string;
  total_trades: number;
  open_trades: number;
  closed_trades: number;
  wins: number;
  losses: number;
  pushes: number;
  voids: number;
  total_staked: number;
  realized_net_pnl: number;
  realized_return_fraction: number;
}

export interface LeaguePerformanceDto {
  sport: string;
  league: string;
  total_trades: number;
  open_trades: number;
  closed_trades: number;
  wins: number;
  losses: number;
  pushes: number;
  voids: number;
  total_staked: number;
  realized_net_pnl: number;
  realized_return_fraction: number;
}

export interface PerformancePointDto {
  bucket_start: string;
  bucket_end?: string;
  realized_net_pnl: number;
  incremental_net_pnl: number;
  cumulative_realized_net_pnl: number;
  cumulative_return_fraction?: number;
  trades_closed: number;
}

export interface HealthDto {
  status: string;
  service?: string;
  version?: string;
  database?: string;
  schema_version: string;
  data_environment: DataEnvironment;
  last_ingest_at?: Record<string, string>;
  opportunities?: number;
  observations?: number;
  trades?: number;
  /** Freshness (backend >= 2026-11-16): "degraded" when ingest stops or the runner is stale. */
  ingest_age_seconds?: number | null;
  max_ingest_age_seconds?: number;
  runner_status?: string | null;
  runner_stale?: boolean;
  degraded_reasons?: string[];
}

/* --------------------------------------------------------------------------------------------
 * View models (what components render)
 * ------------------------------------------------------------------------------------------ */

export interface ObservationView {
  /** False when no usable Pinnacle price existed: fair, edge and EV show "—". */
  fairValid: boolean;
  id: string;
  observedAtEt: string;
  observedAtIso: string;
  source: string;
  marketPricePercent: string;
  fairProbabilityPercent: string;
  edgePoints: string;
  expectedReturnPercent: string;
  quoteAge: string;
  bookStateLabel: string;
  liquidityLabel: string;
}

export interface ObservationListItemView extends ObservationView {
  eventName: string;
  league: string;
  marketLabel: string;
  selectionLabel: string;
  decisionLabel: string;
  researchDecisionLabel: string;
  environment: DataEnvironment;
  scopeLabel: string;
  rawEdgePoints: string;
  /** The book this market side was priced on (Kalshi, Novig, ProphetX). */
  bookLabel: string;
}

export interface OpportunityView {
  id: string;
  /** The book this market side was priced on (Kalshi, Novig, ProphetX). */
  bookLabel: string;
  /**
   * False when the latest Pinnacle reference was stale or otherwise invalid: the fair value
   * and edge shown are not current and the paper strategy will not act on them.
   */
  referenceValid: boolean;
  eventName: string;
  sport: string;
  league: string;
  startsAtEt: string;
  marketLabel: string;
  selectionLabel: string;
  marketPricePercent: string;
  fairProbabilityPercent: string;
  edgePoints: string;
  expectedReturnPercent: string;
  /** EV after fee per $1-payout contract, in cents (e.g. "+0.40¢"). */
  expectedReturnCents: string;
  marketPriceCents: string;
  fairProbabilityCents: string;
  edgeCents: string;
  /** Raw decimal expected return, used for sorting and filtering. */
  expectedReturn: number | null;
  edgeDecimal: number | null;
  bestExpectedReturnPercent: string;
  bestEdgePoints: string;
  bestObservedAtEt: string;
  detectedAtEt: string;
  quoteObservedAtEt: string;
  quoteSource: string;
  lastDetectedAtIso: string;
  status: OpportunityStatus;
  statusLabel: string;
  statusTone: "live" | "upcoming" | "idle" | "error";
  modelLabel: string;
  quoteAge: string;
  observationCount: number;
  tradeCount: number;
  statusReason: string | null;
  observations: ObservationView[];
  environment: DataEnvironment;
  environmentLabel: string;
}

/** Another book's candidate for the same game when the best-venue strategy entered. */
export interface BestVenueAlternativeView {
  bookLabel: string;
  /** The candidate's line when it differs from the trade's ("Spread -2.5 AWAY"); null if same. */
  lineLabel: string | null;
  qualified: boolean;
  askLabel: string;
  evPerContractLabel: string;
  expectedProfitLabel: string;
  reason: string;
}

export interface TradeView {
  id: string;
  /** The book traded (Kalshi for every strategy but the best-venue one). */
  bookLabel: string;
  /** The $10 best-venue strategy (ssd-paper-ev-best). */
  isBestVenue: boolean;
  /** Other books' candidates at entry (best-venue strategy only). */
  alternatives: BestVenueAlternativeView[];
  strategyLabel: string;
  /** "Taker" (ssd-paper-ev, fills at the ask) or "Maker" (ssd-paper-maker, resting bids). */
  strategyKind: "Taker" | "Maker" | "Best venue" | "Research";
  eventName: string;
  sport: string;
  league: string;
  marketLabel: string;
  selectionLabel: string;
  status: DemoTradeStatus;
  statusLabel: string;
  statusTone: "live" | "upcoming" | "idle" | "error";
  stakeLabel: string;
  entryPricePercent: string;
  entryExpectedReturnPercent: string;
  settlementLabel: string;
  payoutLabel: string;
  grossPnlLabel: string;
  netPnlLabel: string;
  netPnlValue: number;
  returnPercentLabel: string;
  openedAtEt: string;
  closedAtEt: string | null;
  entrySourceLabel: string;
  entryObservedAtEt: string;
  entryQuoteAge: string;
  entryLiquidityLabel: string;
  entryFeesLabel: string;
  executionAssumptionLabel: string;
  settlementStatus: "pending" | "resolved" | "unresolved";
  settlementStatusLabel: string;
  settlementSourceLabel: string;
  settlementObservedAtEt: string;
  settlementNote: string | null;
  isSimulated: boolean;
  environment: DataEnvironment;
  environmentLabel: string;
  /** Strategy 2.0.0 presentation: prices and EV in cents per $1-payout contract. */
  lineSourceLabel: string;
  entryAskLabel: string;
  quantityLabel: string;
  feePerContractLabel: string;
  evPerContractLabel: string;
  evPerContractValue: number | null;
  /** Estimate: quantity × EV per contract. Never a realized result. */
  expectedPnlLabel: string;
  expectedPnlValue: number | null;
  startsAtEt: string;
  startsAtIso: string | null;
  openedAtIso: string;
  /** Sort key: the display strings ("Nov 9, …") do not order chronologically. */
  closedAtIso: string | null;
}

export interface PerformancePointView {
  label: string;
  bucketStartEt: string;
  netPnlValue: number;
  cumulativeValue: number;
  cumulativeLabel: string;
  tradesClosed: number;
}

export interface PerformanceView {
  totalNetPnlLabel: string;
  totalNetPnlValue: number;
  totalStakeLabel: string;
  returnPercentLabel: string;
  openTrades: number;
  won: number;
  lost: number;
  push: number;
  void: number;
  settledTrades: number;
  windowLabel: string;
  series: PerformancePointView[];
  breakdownByLeague: LeaguePerformanceView[];
  breakdownByLineSource: LeaguePerformanceView[];
  breakdownByEntryAudit: LeaguePerformanceView[];
  breakdownByStrategyVersion: LeaguePerformanceView[];
  breakdownByStrategy: LeaguePerformanceView[];
  openStakedLabel: string;
  openExpectedPnlLabel: string;
  openExpectedPnlValue: number | null;
  settledExpectedPnlLabel: string;
  settledExpectedPnlValue: number | null;
}

export interface LeaguePerformanceView {
  sport: string;
  league: string;
  totalTrades: number;
  openTrades: number;
  closedTrades: number;
  wins: number;
  losses: number;
  pushes: number;
  voids: number;
  totalStakeLabel: string;
  realizedNetPnlLabel: string;
  realizedNetPnlValue: number;
  returnPercentLabel: string;
}

export interface HealthView {
  statusLabel: string;
  schemaVersion: string;
  environment: DataEnvironment;
  environmentLabel: string;
  lastIngest: Array<{ source: string; atEt: string }>;
}

export type ResearchDataSource = "python-api" | "stale" | "unavailable";

export interface BudgetStatusDto {
  limits: Record<string, number>;
  spent: Record<string, number>;
  remaining: Record<string, number>;
  window_started_at?: string | null;
  window_seconds?: number | null;
  next_window_at?: string | null;
  rollovers?: number;
}

export interface RunnerHealthDto {
  status: string;
  stale: boolean;
  stale_after_seconds: number;
  updated_at: string | null;
  heartbeat_age_seconds: number | null;
  last_success_at: string | null;
  last_failure_at?: string | null;
  last_failure?: string | null;
  cycles_completed: number;
  cycles_failed: number;
  consecutive_failures: number;
  stop_requested: boolean;
  budget: BudgetStatusDto;
  state_dir: string;
}

export interface ProspectiveSummaryDto {
  /** Backend >= 2026-11-16: false while the offline ledger holds no decision. */
  in_use?: boolean;
  source?: string;
  decisions: number;
  rejected: number;
  open: number;
  settled: number;
  unfilled: number;
  uncertain_fills: number;
  realized_net_pnl: string;
  max_drawdown: string;
  realized_by_strategy_version: Record<string, string>;
  recent_decisions: ProspectiveDecisionDto[];
}

export interface ProspectiveDecisionDto {
  decision_key: string;
  decided_at: string;
  decision: string;
  reason: string;
  expected_value_per_contract: string;
  assumed_execution: string;
}

export interface MonitoringDto {
  runner: RunnerHealthDto;
  prospective: ProspectiveSummaryDto;
  paper_coverage?: PaperCoverageDto;
  generated_at: string;
}

export interface PaperCoverageLeagueDto {
  sport: string;
  league: string;
  events: number;
  observations: number;
  fresh_eligible_markets: number;
  positive_net_ev_candidates: number;
  paper_entries: number;
  paper_duplicates?: number;
  rejection_reasons: Array<{ reason: string; count: number }>;
  settlement_coverage: string;
  coverage_gap: string | null;
}

export interface PaperCoverageDto {
  generated_at: string | null;
  leagues: PaperCoverageLeagueDto[];
  unsupported: Array<{ sport: string; league: string | null; reason: string }>;
}

/** View model: formatting only, never a re-derivation of a backend quantity. */
export interface BudgetRowView {
  provider: string;
  spent: number;
  limit: number;
  remaining: number;
  usedPercent: number;
}

export interface MonitoringView {
  status: string;
  statusLabel: string;
  statusTone: "positive" | "negative" | "neutral";
  stale: boolean;
  heartbeatLabel: string;
  lastSuccessLabel: string;
  lastFailureAtLabel: string | null;
  lastFailure: string | null;
  cyclesLabel: string;
  budgetRows: BudgetRowView[];
  budgetWindowLabel: string;
  budgetRolloversLabel: string;
  paperRows: { label: string; value: string; tone: "positive" | "negative" | "neutral" }[];
  /** The offline prospective ledger, which the runner never writes (bug hunt M11). */
  prospectiveInUse: boolean;
  prospectiveDecisions: ProspectiveDecisionView[];
  generatedAtLabel: string;
  coverageGeneratedAtLabel: string;
  coverageRows: PaperCoverageView[];
  unsupportedCoverage: string[];
}

export interface PaperCoverageView {
  sport: string;
  league: string;
  events: number;
  observations: number;
  freshEligibleMarkets: number;
  positiveNetEvCandidates: number;
  paperEntries: number;
  rejectionSummary: string;
  settlementCoverageLabel: string;
  coverageGap: string | null;
}

export interface ProspectiveDecisionView {
  id: string;
  decidedAtLabel: string;
  decisionLabel: string;
  reason: string;
  expectedValueLabel: string;
  executionLabel: string;
}

/**
 * Closing-line value of fee-clearing candidates (backend methodology `clv-v1`,
 * `GET /api/v1/evaluation/closing-line`). Evidence about the pricing method; never a trade
 * record and never realized P&L. Mirrors `ClosingLineReportDTO` in the backend schemas.
 */
export type ClosingLineStatus = "closed" | "awaiting_close" | "censored";

export interface ClosingLineCohortDto {
  candidates: number;
  awaiting_close: number;
  censored: number;
  closed: number;
  closed_events: number;
  mean_net_clv_by_event: number | null;
  standard_error_by_event: number | null;
  mean_net_clv: number | null;
  median_net_clv: number | null;
  positive_share: number | null;
  mean_entry_raw_edge: number | null;
  mean_fair_move: number | null;
  sample_sufficient: boolean;
}

/** `/api/v1/evaluation/closing-line/trades` (`clv-trades-v1`): CLV of the paper trades. */
/**
 * Every scored bet of every strategy as compact rows (`GET /api/v1/research/explorer`, owner
 * 2026-12-10): own paper bets and the replayed backfill, re-cut on the site by league, market,
 * book, price and timing. `columns` names each row's fields.
 */
export interface ResearchExplorerDto {
  methodology_version: string;
  clv_methodology_version: string;
  generated_at: string;
  environment: string;
  replay_generated_at?: string | null;
  replay_coverage?: Record<string, unknown>;
  min_events_for_evidence: number;
  columns: string[];
  events: number;
  rows: (string | number | null)[][];
  /** Per strategy and source ("own" | "backfill"): closed, awaiting_close, censored, excluded. */
  counts: Record<string, Record<string, Record<string, number>>>;
}

export interface TradeClosingLineReportDto {
  methodology_version: string;
  generated_at: string;
  close_window_minutes: number;
  min_events_for_evidence: number;
  summary: ClosingLineCohortDto;
  clean_summary: ClosingLineCohortDto;
  by_strategy?: Record<string, ClosingLineCohortDto>;
  by_strategy_version: Record<string, ClosingLineCohortDto>;
  by_entry_audit: Record<string, ClosingLineCohortDto>;
  by_line_source: Record<string, ClosingLineCohortDto>;
  /** Owner, 2026-12-07: which book each trade went to, and its expected profit per contract at entry. */
  by_venue?: Record<string, ClosingLineCohortDto>;
  by_entry_edge?: Record<string, ClosingLineCohortDto>;
  /** Flagged (invalid) trades in the same scope: counted in no other figure. */
  flagged_summary?: ClosingLineCohortDto | null;
  /** The research paper strategies' own trades (hidden from every other view). */
  by_research_strategy?: Record<string, ClosingLineCohortDto>;
  /** Past valid entries re-cut by each research check; `baseline` = every checkable one. */
  by_research_filter?: Record<string, ClosingLineCohortDto>;
  /** Every best-venue strategy replayed over the saved scans (daily; null before the first run). */
  research_replay?: ResearchReplayDto | null;
}

/** One strategy replayed over the saved scans (backend `research/replay_research_strategies.py`). */
export interface ResearchReplayStrategyDto {
  trades: number;
  closed: number;
  censored: number;
  awaiting_close: number;
  closed_events: number;
  mean_net_clv_by_event: number | null;
  standard_error_by_event: number | null;
  median_net_clv: number | null;
  positive_share: number | null;
  mean_fair_move: number | null;
  /** Sensitivity: unscorable closes (lines moved past the conversion range) at their bound. */
  mean_net_clv_by_event_with_bounds?: number | null;
  censored_line_moved?: Record<string, number>;
  sample_sufficient: boolean;
  excluded?: Record<string, number>;
}

export interface ResearchReplayDto {
  methodology_version: string | null;
  generated_at: string | null;
  coverage: { scans?: number; first?: string; last?: string };
  /** How closely the replayed best-venue strategy matches the bets it really made. */
  check_against_live_best?: { live_events: number; same_bet: number } | null;
  by_strategy: Record<string, ResearchReplayStrategyDto>;
}

/** `/api/v1/paper/maker/orders`: simulated resting orders of ssd-paper-maker. */
export interface MakerOrderReportDto {
  strategy_id: string;
  strategy_version: string;
  margin: number;
  counts_by_status: Record<string, number>;
  fill_rate: number | null;
  /** False once the strategy is retired (it places nothing and checks no fills). */
  active?: boolean;
  retirement_reason?: string | null;
  /** Resting orders cancelled by the retirement itself; excluded from fill_rate. */
  retired_cancelled?: number;
}

export interface TradeClosingLineRowView {
  key: string;
  group: string;
  label: string;
  trades: number;
  closedEvents: number;
  awaiting: number;
  meanLabel: string;
  fairMoveLabel: string;
  tone: "positive" | "negative" | "neutral";
}

export interface ClosingLineItemDto {
  opportunity_id: string;
  event_id: string;
  market_id: string;
  event_name: string;
  sport: string;
  league: string;
  market_type: string;
  strike: number | null;
  selection: string;
  venue_ticker: string | null;
  scheduled_start: string;
  data_environment: string;
  /** "main" | "alternate" | "unknown" (rows scored before v2). */
  line_source?: string;
  status: ClosingLineStatus;
  entry_observation_id: string;
  entry_observed_at: string;
  entry_ask: number;
  entry_fee_per_contract: number;
  entry_fair_probability: number;
  entry_raw_edge: number;
  entry_net_edge: number | null;
  close_observation_id: string | null;
  close_observed_at: string | null;
  close_minutes_before_start: number | null;
  close_fair_probability: number | null;
  close_ask: number | null;
  gross_clv: number | null;
  net_clv: number | null;
  fair_move: number | null;
  venue_move: number | null;
}

export interface ClosingLineReportDto {
  methodology_version: string;
  generated_at: string;
  environment: string;
  lookback_days: number;
  close_window_minutes: number;
  min_events_for_evidence: number;
  entry_rule: string;
  close_rule: string;
  summary: ClosingLineCohortDto;
  by_league: Record<string, ClosingLineCohortDto>;
  by_family: Record<string, ClosingLineCohortDto>;
  by_line_source?: Record<string, ClosingLineCohortDto>;
  items: ClosingLineItemDto[];
}

/** View model: formatting only. */
export interface ClosingLineItemView {
  id: string;
  eventName: string;
  league: string;
  marketLabel: string;
  startLabel: string;
  statusLabel: string;
  status: ClosingLineStatus;
  entryAskLabel: string;
  entryFeeLabel: string;
  entryRawEdgeLabel: string;
  closeFairLabel: string;
  netClvLabel: string;
  netClvTone: "positive" | "negative" | "neutral";
  lineSourceLabel: string;
}

export interface ClosingLineCohortView {
  key: string;
  label: string;
  candidates: number;
  closed: number;
  closedEvents: number;
  meanLabel: string;
  tone: "positive" | "negative" | "neutral";
  sampleSufficient: boolean;
}

export interface ClosingLineView {
  methodologyVersion: string;
  generatedAtLabel: string;
  windowLabel: string;
  entryRule: string;
  closeRule: string;
  counts: { label: string; value: string }[];
  meanByEventLabel: string;
  meanByEventTone: "positive" | "negative" | "neutral";
  positiveShareLabel: string;
  sampleSufficient: boolean;
  sampleLabel: string;
  byLineSource: ClosingLineCohortView[];
  items: ClosingLineItemView[];
}

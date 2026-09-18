import type {
  DemoTradeDto,
  EventDto,
  HealthDto,
  ListEnvelope,
  MarketDto,
  ObservationDto,
  OpportunityDto,
  PerformancePointDto,
  PerformanceSummaryDto
} from "@/lib/research/types";

/**
 * Deterministic synthetic fixtures shaped exactly like the backend read API
 * (contract v1). No randomness: every value below is fixed so the dashboard, tests and
 * screenshots stay reproducible.
 *
 * Trade maths follows the contract formulas:
 *   quantity = stake / entry_price
 *   payout   = quantity × settlement_price   (1 won, 0 lost, stake/quantity push|void)
 *   gross    = payout − stake
 *   net      = gross − entry_fee_per_contract × quantity
 *   return   = net / stake
 *
 * These values are demo data. They are never presented as live.
 */

export const FIXTURE_GENERATED_AT = "2026-09-18T02:20:00Z";

export const fixtureEvents: EventDto[] = [
  {
    event_id: "evt_cfb_mich_utep",
    display_name: "UTEP Miners at Michigan Wolverines",
    sport: "football",
    league: "NCAAF",
    home_participant: "Michigan Wolverines",
    away_participant: "UTEP Miners",
    scheduled_start: "2026-09-19T19:30:00Z",
    state: "scheduled"
  },
  {
    event_id: "evt_mlb_nyy_ari",
    display_name: "New York Yankees at Arizona Diamondbacks",
    sport: "baseball",
    league: "MLB",
    home_participant: "Arizona Diamondbacks",
    away_participant: "New York Yankees",
    scheduled_start: "2026-09-19T01:40:00Z",
    state: "scheduled"
  },
  {
    event_id: "evt_nba_nyk_bos",
    display_name: "New York Knicks at Boston Celtics",
    sport: "basketball",
    league: "NBA",
    home_participant: "Boston Celtics",
    away_participant: "New York Knicks",
    scheduled_start: "2026-10-22T23:30:00Z",
    state: "scheduled"
  },
  {
    event_id: "evt_nhl_njd_nyr",
    display_name: "New Jersey Devils at New York Rangers",
    sport: "hockey",
    league: "NHL",
    home_participant: "New York Rangers",
    away_participant: "New Jersey Devils",
    scheduled_start: "2026-09-21T23:00:00Z",
    state: "scheduled"
  },
  {
    event_id: "evt_epl_ars_che",
    display_name: "Chelsea at Arsenal",
    sport: "soccer",
    league: "EPL",
    home_participant: "Arsenal",
    away_participant: "Chelsea",
    scheduled_start: "2026-09-20T15:00:00Z",
    state: "scheduled"
  },
  {
    event_id: "evt_ucl_rma_int",
    display_name: "Inter at Real Madrid",
    sport: "soccer",
    league: "UCL",
    home_participant: "Real Madrid",
    away_participant: "Inter",
    scheduled_start: "2026-09-16T19:00:00Z",
    state: "final"
  },
  {
    event_id: "evt_nfl_buf_kc",
    display_name: "Buffalo Bills at Kansas City Chiefs",
    sport: "football",
    league: "NFL",
    home_participant: "Kansas City Chiefs",
    away_participant: "Buffalo Bills",
    scheduled_start: "2026-09-17T00:20:00Z",
    state: "live"
  },
  {
    event_id: "evt_atp_sin_alc",
    display_name: "Jannik Sinner vs Carlos Alcaraz",
    sport: "tennis",
    league: "ATP",
    home_participant: "Jannik Sinner",
    away_participant: "Carlos Alcaraz",
    scheduled_start: "2026-09-08T20:00:00Z",
    state: "final"
  }
];

export const fixtureMarkets: MarketDto[] = [
  {
    market_id: "mkt_cfb_mich_ml",
    market_type: "MONEY",
    period: "full",
    strike: null,
    is_live: false,
    venue: "kalshi",
    venue_ticker: "KXNCAAF-26SEP19MICH-UTEP-MICH",
    yes_side: "Michigan Wolverines"
  },
  {
    market_id: "mkt_mlb_nyy_ml",
    market_type: "MONEY",
    period: "full",
    strike: null,
    is_live: false,
    venue: "kalshi",
    venue_ticker: "KXMLB-26SEP18NYYARI-NYY",
    yes_side: "New York Yankees"
  },
  {
    market_id: "mkt_nba_nyk_ml",
    market_type: "MONEY",
    period: "full",
    strike: null,
    is_live: false,
    venue: "kalshi",
    venue_ticker: "KXNBA-26OCT22NYKBOS-NYK",
    yes_side: "New York Knicks"
  },
  {
    market_id: "mkt_nhl_nyr_spread",
    market_type: "SPREAD",
    period: "full",
    strike: "-1.5",
    is_live: false,
    venue: "kalshi",
    venue_ticker: "KXNHL-26SEP21NJDNJR-NYR-15",
    yes_side: "New York Rangers"
  },
  {
    market_id: "mkt_mlb_total",
    market_type: "TOTAL",
    period: "full",
    strike: "8.5",
    is_live: false,
    venue: "kalshi",
    venue_ticker: "KXMLBTOTAL-26SEP18NYYARI-85",
    yes_side: null
  },
  {
    market_id: "mkt_epl_ars_ml",
    market_type: "MONEY",
    period: "full",
    strike: null,
    is_live: false,
    venue: "kalshi",
    venue_ticker: "KXEPL-26SEP20ARSCHE-ARS",
    yes_side: "Arsenal"
  },
  {
    market_id: "mkt_ucl_int_ml",
    market_type: "MONEY",
    period: "full",
    strike: null,
    is_live: false,
    venue: "kalshi",
    venue_ticker: "KXUCL-26SEP16RMAINT-INT",
    yes_side: "Inter"
  },
  {
    market_id: "mkt_nfl_buf_spread",
    market_type: "SPREAD",
    period: "full",
    strike: "+2.5",
    is_live: true,
    venue: "kalshi",
    venue_ticker: "KXNFL-26SEP16BUFKC-BUF-25",
    yes_side: "Buffalo Bills"
  },
  {
    market_id: "mkt_atp_sin_ml",
    market_type: "MONEY",
    period: "full",
    strike: null,
    is_live: false,
    venue: "kalshi",
    venue_ticker: "KXATP-26SEP08SINALC-SIN",
    yes_side: "Jannik Sinner"
  }
];

function observation(
  id: string,
  marketId: string,
  selection: string,
  opportunityId: string | null,
  observedAt: string,
  marketPrice: number,
  fairProbability: number,
  quoteAgeSeconds: number
): ObservationDto {
  return {
    observation_id: id,
    market_id: marketId,
    selection,
    opportunity_id: opportunityId,
    observed_at: observedAt,
    ingested_at: observedAt,
    source: "owls_insight",
    market_price: marketPrice,
    market_implied_probability: marketPrice,
    fair_price: fairProbability,
    fair_probability: fairProbability,
    probability_edge: Number((fairProbability - marketPrice).toFixed(6)),
    expected_return: Number(((fairProbability - marketPrice) * 0.84).toFixed(6)),
    fee_per_contract: 0.011,
    quote_age_seconds: quoteAgeSeconds,
    book_state: "ok",
    available_liquidity: 1800
  };
}

const michiganObservations = [
  observation("obs_fb_1", "mkt_cfb_mich_ml", "YES", "opp_0001_active_football", "2026-09-18T00:05:00Z", 0.405, 0.4701, 412),
  observation("obs_fb_2", "mkt_cfb_mich_ml", "YES", "opp_0001_active_football", "2026-09-18T01:12:00Z", 0.418, 0.4702, 180),
  observation("obs_fb_3", "mkt_cfb_mich_ml", "YES", "opp_0001_active_football", "2026-09-18T02:15:00Z", 0.42, 0.4695, 63.5)
];

const knicksObservations = [
  observation("obs_nyk_1", "mkt_nba_nyk_ml", "YES", "opp_0002_active_basketball", "2026-09-17T21:30:00Z", 0.53, 0.5871, 905),
  observation("obs_nyk_2", "mkt_nba_nyk_ml", "YES", "opp_0002_active_basketball", "2026-09-18T00:48:00Z", 0.55, 0.589, 240)
];

const totalObservations = [
  observation("obs_total_1", "mkt_mlb_total", "OVER", "opp_0003_active_total", "2026-09-17T22:10:00Z", 0.44, 0.5031, 780),
  observation("obs_total_2", "mkt_mlb_total", "OVER", "opp_0003_active_total", "2026-09-18T01:55:00Z", 0.47, 0.512, 300)
];

const rangersObservations = [
  observation("obs_nyr_1", "mkt_nhl_nyr_spread", "YES", "opp_0004_active_hockey", "2026-09-17T23:05:00Z", 0.585, 0.6302, 640),
  observation("obs_nyr_2", "mkt_nhl_nyr_spread", "YES", "opp_0004_active_hockey", "2026-09-18T02:05:00Z", 0.61, 0.638, 420)
];

const arsenalObservations = [
  observation("obs_ars_1", "mkt_epl_ars_ml", "YES", "opp_0005_expired_soccer", "2026-09-16T14:00:00Z", 0.3, 0.3522, 3600),
  observation("obs_ars_2", "mkt_epl_ars_ml", "YES", "opp_0005_expired_soccer", "2026-09-16T18:30:00Z", 0.33, 0.3411, 5400)
];

const interObservations = [
  observation("obs_int_1", "mkt_ucl_int_ml", "YES", "opp_0007_invalidated_soccer", "2026-09-15T12:00:00Z", 0.52, 0.6014, 2100),
  observation("obs_int_2", "mkt_ucl_int_ml", "YES", "opp_0007_invalidated_soccer", "2026-09-15T18:00:00Z", 0.55, 0.6102, 6400)
];

const billsObservations = [
  observation("obs_buf_1", "mkt_nfl_buf_spread", "YES", "opp_0008_event_started_nfl", "2026-09-16T23:40:00Z", 0.49, 0.5401, 900),
  observation("obs_buf_2", "mkt_nfl_buf_spread", "YES", "opp_0008_event_started_nfl", "2026-09-17T00:05:00Z", 0.5, 0.5412, 1500)
];

const sinnerObservations = [
  observation("obs_sin_1", "mkt_atp_sin_ml", "YES", "opp_0006_settled_tennis", "2026-09-08T17:20:00Z", 0.44, 0.5203, 1200),
  observation("obs_sin_2", "mkt_atp_sin_ml", "YES", "opp_0006_settled_tennis", "2026-09-08T19:10:00Z", 0.45, 0.5341, 600)
];

export const fixtureOpportunities: OpportunityDto[] = [
  {
    opportunity_id: "opp_0001_active_football",
    event_id: "evt_cfb_mich_utep",
    market_id: "mkt_cfb_mich_ml",
    selection: "YES",
    model_id: "devig-fair-value",
    model_version: "0.4.1",
    first_detected_at: "2026-09-18T00:05:00Z",
    last_detected_at: "2026-09-18T02:15:00Z",
    last_qualifying_at: "2026-09-18T02:15:00Z",
    status: "active",
    data_environment: "synthetic",
    event: fixtureEvents[0],
    market: fixtureMarkets[0],
    latest_observation: michiganObservations[2],
    observations: michiganObservations
  },
  {
    opportunity_id: "opp_0002_active_basketball",
    event_id: "evt_nba_nyk_bos",
    market_id: "mkt_nba_nyk_ml",
    selection: "YES",
    model_id: "devig-fair-value",
    model_version: "0.4.1",
    first_detected_at: "2026-09-17T21:30:00Z",
    last_detected_at: "2026-09-18T00:48:00Z",
    last_qualifying_at: "2026-09-18T00:48:00Z",
    status: "active",
    data_environment: "synthetic",
    event: fixtureEvents[2],
    market: fixtureMarkets[2],
    latest_observation: knicksObservations[1],
    observations: knicksObservations
  },
  {
    opportunity_id: "opp_0003_active_total",
    event_id: "evt_mlb_nyy_ari",
    market_id: "mkt_mlb_total",
    selection: "OVER",
    model_id: "devig-fair-value",
    model_version: "0.4.1",
    first_detected_at: "2026-09-17T22:10:00Z",
    last_detected_at: "2026-09-18T01:55:00Z",
    last_qualifying_at: "2026-09-18T01:55:00Z",
    status: "active",
    data_environment: "synthetic",
    event: fixtureEvents[1],
    market: fixtureMarkets[4],
    latest_observation: totalObservations[1],
    observations: totalObservations
  },
  {
    opportunity_id: "opp_0004_active_hockey",
    event_id: "evt_nhl_njd_nyr",
    market_id: "mkt_nhl_nyr_spread",
    selection: "YES",
    model_id: "devig-fair-value",
    model_version: "0.3.9",
    first_detected_at: "2026-09-17T23:05:00Z",
    last_detected_at: "2026-09-18T02:05:00Z",
    last_qualifying_at: "2026-09-18T02:05:00Z",
    status: "active",
    data_environment: "synthetic",
    event: fixtureEvents[3],
    market: fixtureMarkets[3],
    latest_observation: rangersObservations[1],
    observations: rangersObservations
  },
  {
    opportunity_id: "opp_0005_expired_soccer",
    event_id: "evt_epl_ars_che",
    market_id: "mkt_epl_ars_ml",
    selection: "YES",
    model_id: "devig-fair-value",
    model_version: "0.4.0",
    first_detected_at: "2026-09-16T14:00:00Z",
    last_detected_at: "2026-09-16T18:30:00Z",
    last_qualifying_at: "2026-09-16T15:40:00Z",
    status: "expired",
    data_environment: "synthetic",
    event: fixtureEvents[4],
    market: fixtureMarkets[5],
    latest_observation: arsenalObservations[1],
    observations: arsenalObservations
  },
  {
    opportunity_id: "opp_0006_settled_tennis",
    event_id: "evt_atp_sin_alc",
    market_id: "mkt_atp_sin_ml",
    selection: "YES",
    model_id: "devig-fair-value",
    model_version: "0.3.9",
    first_detected_at: "2026-09-08T17:20:00Z",
    last_detected_at: "2026-09-08T19:10:00Z",
    last_qualifying_at: "2026-09-08T19:10:00Z",
    status: "settled",
    data_environment: "synthetic",
    event: fixtureEvents[7],
    market: fixtureMarkets[8],
    latest_observation: sinnerObservations[1],
    observations: sinnerObservations
  },
  {
    opportunity_id: "opp_0007_invalidated_soccer",
    event_id: "evt_ucl_rma_int",
    market_id: "mkt_ucl_int_ml",
    selection: "YES",
    model_id: "devig-fair-value",
    model_version: "0.4.0",
    first_detected_at: "2026-09-15T12:00:00Z",
    last_detected_at: "2026-09-15T18:00:00Z",
    last_qualifying_at: null,
    status: "invalidated",
    data_environment: "synthetic",
    event: fixtureEvents[5],
    market: fixtureMarkets[6],
    latest_observation: interObservations[1],
    observations: interObservations
  },
  {
    opportunity_id: "opp_0008_event_started_nfl",
    event_id: "evt_nfl_buf_kc",
    market_id: "mkt_nfl_buf_spread",
    selection: "YES",
    model_id: "devig-fair-value",
    model_version: "0.4.1",
    first_detected_at: "2026-09-16T23:40:00Z",
    last_detected_at: "2026-09-17T00:05:00Z",
    last_qualifying_at: "2026-09-17T00:05:00Z",
    status: "event_started",
    data_environment: "synthetic",
    event: fixtureEvents[6],
    market: fixtureMarkets[7],
    latest_observation: billsObservations[1],
    observations: billsObservations
  }
];

export const fixtureTrades: DemoTradeDto[] = [
  {
    demo_trade_id: "trd_0001_open_mich",
    opportunity_id: "opp_0001_active_football",
    event_id: "evt_cfb_mich_utep",
    market_id: "mkt_cfb_mich_ml",
    selection: "YES",
    strategy_id: "paper-devig",
    strategy_version: "1.2.0",
    status: "open",
    opened_at: "2026-09-18T01:10:00Z",
    closed_at: null,
    stake: 250,
    quantity: 595.2381,
    entry_price: 0.42,
    entry_fair_probability: 0.4695,
    entry_probability_edge: 0.0495,
    entry_expected_return: 0.0412,
    entry_fee_per_contract: 0.012,
    settlement_price: null,
    payout: null,
    gross_pnl: null,
    net_pnl: null,
    return_fraction: null,
    is_simulated: true,
    data_environment: "synthetic",
    event: fixtureEvents[0],
    market: fixtureMarkets[0]
  },
  {
    demo_trade_id: "trd_0002_won_knicks",
    opportunity_id: "opp_0002_active_basketball",
    event_id: "evt_nba_nyk_bos",
    market_id: "mkt_nba_nyk_ml",
    selection: "YES",
    strategy_id: "paper-devig",
    strategy_version: "1.2.0",
    status: "won",
    opened_at: "2026-09-12T18:00:00Z",
    closed_at: "2026-09-13T02:30:00Z",
    stake: 300,
    quantity: 789.4737,
    entry_price: 0.38,
    entry_fair_probability: 0.4291,
    entry_probability_edge: 0.0491,
    entry_expected_return: 0.0408,
    entry_fee_per_contract: 0.014,
    settlement_price: 1,
    payout: 789.4737,
    gross_pnl: 489.4737,
    net_pnl: 478.4211,
    return_fraction: 1.594737,
    is_simulated: true,
    data_environment: "synthetic",
    event: fixtureEvents[2],
    market: fixtureMarkets[2]
  },
  {
    demo_trade_id: "trd_0003_lost_nhl",
    opportunity_id: "opp_0004_active_hockey",
    event_id: "evt_nhl_njd_nyr",
    market_id: "mkt_nhl_nyr_spread",
    selection: "YES",
    strategy_id: "paper-devig",
    strategy_version: "1.1.4",
    status: "lost",
    opened_at: "2026-09-11T22:15:00Z",
    closed_at: "2026-09-12T03:05:00Z",
    stake: 200,
    quantity: 363.6364,
    entry_price: 0.55,
    entry_fair_probability: 0.5890,
    entry_probability_edge: 0.039,
    entry_expected_return: 0.0312,
    entry_fee_per_contract: 0.0105,
    settlement_price: 0,
    payout: 0,
    gross_pnl: -200,
    net_pnl: -203.8182,
    return_fraction: -1.019091,
    is_simulated: true,
    data_environment: "synthetic",
    event: fixtureEvents[3],
    market: fixtureMarkets[3]
  },
  {
    demo_trade_id: "trd_0004_push_total",
    opportunity_id: "opp_0003_active_total",
    event_id: "evt_mlb_nyy_ari",
    market_id: "mkt_mlb_total",
    selection: "OVER",
    strategy_id: "paper-devig",
    strategy_version: "1.2.0",
    status: "push",
    opened_at: "2026-09-10T19:00:00Z",
    closed_at: "2026-09-11T01:10:00Z",
    stake: 150,
    quantity: 300,
    entry_price: 0.5,
    entry_fair_probability: 0.5412,
    entry_probability_edge: 0.0412,
    entry_expected_return: 0.0341,
    entry_fee_per_contract: 0.0123,
    settlement_price: 0.5,
    payout: 150,
    gross_pnl: 0,
    net_pnl: -3.69,
    return_fraction: -0.0246,
    is_simulated: true,
    data_environment: "synthetic",
    event: fixtureEvents[1],
    market: fixtureMarkets[4]
  },
  {
    demo_trade_id: "trd_0005_void_ucl",
    opportunity_id: "opp_0007_invalidated_soccer",
    event_id: "evt_ucl_rma_int",
    market_id: "mkt_ucl_int_ml",
    selection: "YES",
    strategy_id: "paper-devig",
    strategy_version: "1.1.4",
    status: "void",
    opened_at: "2026-09-09T17:30:00Z",
    closed_at: "2026-09-09T21:00:00Z",
    stake: 120,
    quantity: 193.5484,
    entry_price: 0.62,
    entry_fair_probability: 0.6701,
    entry_probability_edge: 0.0501,
    entry_expected_return: 0.0398,
    entry_fee_per_contract: 0.009,
    settlement_price: 0.62,
    payout: 120,
    gross_pnl: 0,
    net_pnl: -1.7419,
    return_fraction: -0.014516,
    is_simulated: true,
    data_environment: "synthetic",
    event: fixtureEvents[5],
    market: fixtureMarkets[6]
  },
  {
    demo_trade_id: "trd_0006_closed_atp",
    opportunity_id: "opp_0006_settled_tennis",
    event_id: "evt_atp_sin_alc",
    market_id: "mkt_atp_sin_ml",
    selection: "YES",
    strategy_id: "paper-momentum",
    strategy_version: "0.9.2",
    status: "closed",
    opened_at: "2026-09-08T20:05:00Z",
    closed_at: "2026-09-09T00:40:00Z",
    stake: 180,
    quantity: 400,
    entry_price: 0.45,
    entry_fair_probability: 0.5203,
    entry_probability_edge: 0.0703,
    entry_expected_return: 0.0551,
    entry_fee_per_contract: 0.011,
    settlement_price: 0.58,
    payout: 232,
    gross_pnl: 52,
    net_pnl: 47.6,
    return_fraction: 0.264444,
    is_simulated: true,
    data_environment: "synthetic",
    event: fixtureEvents[7],
    market: fixtureMarkets[8]
  },
  {
    demo_trade_id: "trd_0007_open_yankees",
    opportunity_id: "opp_0003_active_total",
    event_id: "evt_mlb_nyy_ari",
    market_id: "mkt_mlb_total",
    selection: "OVER",
    strategy_id: "paper-devig",
    strategy_version: "1.2.0",
    status: "open",
    opened_at: "2026-09-17T23:40:00Z",
    closed_at: null,
    stake: 400,
    quantity: 1333.3333,
    entry_price: 0.3,
    entry_fair_probability: 0.3612,
    entry_probability_edge: 0.0612,
    entry_expected_return: 0.0488,
    entry_fee_per_contract: 0.013,
    settlement_price: null,
    payout: null,
    gross_pnl: null,
    net_pnl: null,
    return_fraction: null,
    is_simulated: true,
    data_environment: "synthetic",
    event: fixtureEvents[1],
    market: fixtureMarkets[4]
  },
  {
    demo_trade_id: "trd_0008_won_mlb",
    opportunity_id: "opp_0002_active_basketball",
    event_id: "evt_mlb_nyy_ari",
    market_id: "mkt_nba_nyk_ml",
    selection: "YES",
    strategy_id: "paper-devig",
    strategy_version: "1.2.0",
    status: "won",
    opened_at: "2026-09-14T23:10:00Z",
    closed_at: "2026-09-15T03:20:00Z",
    stake: 220,
    quantity: 360.6557,
    entry_price: 0.61,
    entry_fair_probability: 0.6691,
    entry_probability_edge: 0.0591,
    entry_expected_return: 0.0455,
    entry_fee_per_contract: 0.0104,
    settlement_price: 1,
    payout: 360.6557,
    gross_pnl: 140.6557,
    net_pnl: 136.9049,
    return_fraction: 0.622295,
    is_simulated: true,
    data_environment: "synthetic",
    event: fixtureEvents[1],
    market: fixtureMarkets[2]
  }
];

export const fixturePerformanceSummary: PerformanceSummaryDto = {
  strategy_id: "demo-baseline",
  environment: "synthetic",
  since: "2026-09-08T00:00:00Z",
  until: "2026-09-18T02:20:00Z",
  total_trades: 8,
  open_trades: 2,
  closed_trades: 5,
  wins: 2,
  losses: 1,
  pushes: 1,
  voids: 1,
  realized_gross_pnl: 482.1286,
  realized_net_pnl: 453.6759,
  realized_return_fraction: 0.387757,
  total_staked: 1170,
  total_payout: 1652.1286,
  average_entry_expected_return: 0.0408,
  average_entry_probability_edge: 0.0532,
  first_opened_at: "2026-09-08T20:05:00Z",
  last_closed_at: "2026-09-15T03:20:00Z"
};

export const fixturePerformanceSeries: PerformancePointDto[] = [
  { bucket_start: "2026-09-09T00:00:00Z", bucket_end: "2026-09-09T00:00:00Z", realized_net_pnl: 45.8581, incremental_net_pnl: 45.8581, cumulative_realized_net_pnl: 45.8581, cumulative_return_fraction: 0, trades_closed: 2 },
  { bucket_start: "2026-09-11T00:00:00Z", bucket_end: "2026-09-11T00:00:00Z", realized_net_pnl: -3.69, incremental_net_pnl: -3.69, cumulative_realized_net_pnl: 42.1681, cumulative_return_fraction: 0, trades_closed: 1 },
  { bucket_start: "2026-09-12T00:00:00Z", bucket_end: "2026-09-12T00:00:00Z", realized_net_pnl: -203.8182, incremental_net_pnl: -203.8182, cumulative_realized_net_pnl: -161.6501, cumulative_return_fraction: 0, trades_closed: 1 },
  { bucket_start: "2026-09-13T00:00:00Z", bucket_end: "2026-09-13T00:00:00Z", realized_net_pnl: 478.4211, incremental_net_pnl: 478.4211, cumulative_realized_net_pnl: 316.771, cumulative_return_fraction: 0, trades_closed: 1 },
  { bucket_start: "2026-09-15T00:00:00Z", bucket_end: "2026-09-15T00:00:00Z", realized_net_pnl: 136.9049, incremental_net_pnl: 136.9049, cumulative_realized_net_pnl: 453.6759, cumulative_return_fraction: 0, trades_closed: 1 }
];

export const fixtureHealth: HealthDto = {
  status: "ok",
  service: "nfr-fair-value-research",
  version: "1.0.0",
  database: "ok",
  opportunities: 8,
  observations: 16,
  trades: 8,
  schema_version: "2026-09-18-v1",
  data_environment: "synthetic",
  last_ingest_at: {
    owls_insight: "2026-09-18T02:10:00Z",
    kalshi: "2026-09-18T02:12:00Z"
  }
};

export const fixtureOpportunityEnvelope: ListEnvelope<OpportunityDto> = {
  items: fixtureOpportunities,
  total: fixtureOpportunities.length,
  limit: 50,
  offset: 0
};

export const fixtureTradeEnvelope: ListEnvelope<DemoTradeDto> = {
  items: fixtureTrades,
  total: fixtureTrades.length,
  limit: 50,
  offset: 0
};

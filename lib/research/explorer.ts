import { EARLY_GAMES, EVIDENCE_GAMES, EVIDENCE_SE, STRATEGY_CATALOGUE, type Tier } from "@/lib/research/strategies";
import type { ResearchExplorerDto } from "@/lib/research/types";

/**
 * The research explorer (owner, 2026-12-10: "toggle which individual sports are present in the
 * data so we can investigate if there are specific combinations that may be profitable").
 *
 * Every scored bet arrives as one row; any combination of leagues, market types, books, price
 * bands and timing is re-aggregated here exactly as the backend reports do: the mean of
 * per-game means, with the standard error across games. Searching many combinations finds
 * some that look good by chance, so every view also carries the bar adjusted for how many
 * combinations are on screen (`searchBar`).
 */

export type Source = "backfill" | "own";
export type Basis = "robust" | "proportional";
export type Dimension = "league" | "market" | "venue" | "price" | "lead";

export interface Bet {
  strategy: string;
  source: Source;
  event: number;
  league: string;
  market: string;
  venue: string;
  price: string;
  lead: string;
  clv: number;
  clvProportional: number | null;
  pnl: number | null;
}

export interface Filters {
  league: Set<string>;
  market: Set<string>;
  venue: Set<string>;
  price: Set<string>;
  lead: Set<string>;
}

export interface Figure {
  games: number;
  bets: number;
  mean: number | null;
  se: number | null;
  z: number | null;
  pnl: number | null;
  settled: number;
}

export const DIMENSIONS: { id: Dimension; label: string }[] = [
  { id: "league", label: "League" },
  { id: "market", label: "Market" },
  { id: "venue", label: "Book" },
  { id: "price", label: "Price" },
  { id: "lead", label: "Time to start" }
];

/** Sports in display order; a league not listed falls under Other. */
export const SPORTS: { sport: string; leagues: string[] }[] = [
  { sport: "Basketball", leagues: ["NBA", "NCAAB", "WNBA", "EUROLEAGUE"] },
  { sport: "Hockey", leagues: ["NHL", "NCAAH"] },
  { sport: "Football", leagues: ["NFL", "NCAAF"] },
  { sport: "Soccer", leagues: ["EPL", "UCL", "MLS", "LALIGA", "SERIEA", "BUNDESLIGA", "LIGUE1", "UEL"] },
  { sport: "Baseball", leagues: ["MLB"] },
  { sport: "Tennis", leagues: ["ATP", "WTA"] }
];

export function sportOf(league: string): string {
  return SPORTS.find((x) => x.leagues.includes(league))?.sport ?? "Other";
}

const MARKETS: Record<string, string> = { MONEY: "Moneyline", SPREAD: "Spread", TOTAL: "Total" };
const VENUES: Record<string, string> = { kalshi: "Kalshi", novig: "Novig", prophetx: "ProphetX" };
export const PRICE_BANDS = ["Under 30¢", "30–70¢", "Over 70¢"];
export const LEAD_BANDS = ["Under 1 h", "1–6 h", "6–24 h", "24 h+"];

export function priceBand(price: number | null): string {
  if (price === null) return "Unknown";
  return price < 0.3 ? PRICE_BANDS[0] : price <= 0.7 ? PRICE_BANDS[1] : PRICE_BANDS[2];
}

export function leadBand(minutes: number | null): string {
  if (minutes === null) return "Unknown";
  return minutes < 60 ? LEAD_BANDS[0] : minutes < 360 ? LEAD_BANDS[1] : minutes < 1440 ? LEAD_BANDS[2] : LEAD_BANDS[3];
}

export function labelOf(dimension: Dimension, value: string): string {
  if (dimension === "market") return MARKETS[value] ?? value;
  if (dimension === "venue") return VENUES[value] ?? value;
  return value;
}

/** Rows to bets, by column name (the backend may add columns; order is never assumed). */
export function parseBets(dto: ResearchExplorerDto): Bet[] {
  const at = (name: string) => dto.columns.indexOf(name);
  const c = {
    strategy: at("strategy_id"),
    source: at("source"),
    event: at("event"),
    league: at("league"),
    market: at("market_type"),
    venue: at("venue"),
    price: at("price"),
    lead: at("lead_minutes"),
    clv: at("net_clv"),
    proportional: at("net_clv_proportional"),
    pnl: at("net_pnl")
  };
  const num = (row: (string | number | null)[], i: number) => (i >= 0 && typeof row[i] === "number" ? (row[i] as number) : null);
  const str = (row: (string | number | null)[], i: number) => (i >= 0 && row[i] !== null ? String(row[i]) : "unknown");
  const bets: Bet[] = [];
  for (const row of dto.rows) {
    const clv = num(row, c.clv);
    if (clv === null) continue;
    bets.push({
      strategy: str(row, c.strategy),
      source: str(row, c.source) === "own" ? "own" : "backfill",
      event: num(row, c.event) ?? -1,
      league: str(row, c.league),
      market: str(row, c.market),
      venue: str(row, c.venue),
      price: priceBand(num(row, c.price)),
      lead: leadBand(num(row, c.lead)),
      clv,
      clvProportional: num(row, c.proportional),
      pnl: num(row, c.pnl)
    });
  }
  return bets;
}

export function valueOf(bet: Bet, dimension: Dimension): string {
  return bet[dimension];
}

/** Every value of a dimension present in the bets, in a stable, sensible order. */
export function valuesOf(bets: Bet[], dimension: Dimension): string[] {
  const seen = new Set(bets.map((b) => valueOf(b, dimension)));
  const order =
    dimension === "price"
      ? PRICE_BANDS
      : dimension === "lead"
        ? LEAD_BANDS
        : dimension === "market"
          ? Object.keys(MARKETS)
          : dimension === "venue"
            ? Object.keys(VENUES)
            : SPORTS.flatMap((x) => x.leagues);
  const known = order.filter((v) => seen.has(v));
  const rest = [...seen].filter((v) => !order.includes(v)).sort();
  return [...known, ...rest];
}

export function allFilters(bets: Bet[]): Filters {
  return {
    league: new Set(valuesOf(bets, "league")),
    market: new Set(valuesOf(bets, "market")),
    venue: new Set(valuesOf(bets, "venue")),
    price: new Set(valuesOf(bets, "price")),
    lead: new Set(valuesOf(bets, "lead"))
  };
}

/** Kept by every filter, optionally ignoring one dimension (the grid's own columns). */
export function passes(bet: Bet, filters: Filters, ignore?: Dimension): boolean {
  return (Object.keys(filters) as Dimension[]).every((d) => d === ignore || filters[d].has(valueOf(bet, d)));
}

/** Mean of per-game means and its standard error across games, as the reports compute it. */
export function aggregate(bets: Bet[], basis: Basis = "robust"): Figure {
  const games = new Map<number, number[]>();
  let n = 0;
  let pnl = 0;
  let settled = 0;
  for (const bet of bets) {
    const value = basis === "proportional" ? bet.clvProportional : bet.clv;
    if (value !== null) {
      n += 1;
      const list = games.get(bet.event);
      if (list) list.push(value);
      else games.set(bet.event, [value]);
    }
    if (bet.pnl !== null) {
      pnl += bet.pnl;
      settled += 1;
    }
  }
  const means = [...games.values()].map((v) => v.reduce((a, b) => a + b, 0) / v.length);
  const count = means.length;
  const mean = count ? means.reduce((a, b) => a + b, 0) / count : null;
  let se: number | null = null;
  if (count >= 2 && mean !== null) {
    const variance = means.reduce((a, b) => a + (b - mean) ** 2, 0) / (count - 1);
    se = Math.sqrt(variance / count);
  }
  const z = mean !== null && se !== null && se > 0 ? mean / se : null;
  return { games: count, bets: n, mean, se, z, pnl: settled ? pnl : null, settled };
}

/** Inverse of the standard normal distribution (Acklam's approximation, |error| < 1.2e-9). */
export function normalQuantile(p: number): number {
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const low = 0.02425;
  if (p < low) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p > 1 - low) return -normalQuantile(1 - p);
  const q = p - 0.5;
  const r = q * q;
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

/**
 * How many standard errors a figure needs when it is the best of `looks` combinations: the
 * one-sided 2.3% chance of the fixed 2-SE bar, shared across them (Bonferroni). One look is
 * the fixed bar itself.
 */
export function searchBar(looks: number): number {
  if (looks <= 1) return EVIDENCE_SE;
  const tail = 1 - 0.97725; // P(z > 2)
  return Math.max(EVIDENCE_SE, normalQuantile(1 - tail / looks));
}

export type Standing = "early" | "losing" | "none" | "ahead" | "lead" | "candidate";

/**
 * Where a figure stands: under 30 games it is too early; 2+ SE below zero it is losing to the
 * close; 1-2 SE above it is ahead but unproven; 2+ SE above it is a lead that could be chance
 * among many looks; over the search-adjusted bar on 100+ games it is worth a forward test as
 * its own research strategy.
 */
export function standing(figure: Figure, bar: number): Standing {
  if (figure.games < EARLY_GAMES || figure.z === null) return "early";
  if (figure.z >= bar && figure.games >= EVIDENCE_GAMES) return "candidate";
  if (figure.z >= EVIDENCE_SE) return "lead";
  if (figure.z >= 1) return "ahead";
  if (figure.z <= -EVIDENCE_SE) return "losing";
  return "none";
}

export interface StrategyRow {
  id: string;
  name: string;
  tier: Tier;
  all: Figure;
  filtered: Figure;
}

export function strategyName(id: string): { name: string; tier: Tier } {
  const entry = STRATEGY_CATALOGUE[id];
  return entry ? { name: entry.name, tier: entry.tier } : { name: id, tier: "test" };
}

const TIER_ORDER: Tier[] = ["live", "paper", "test", "retired"];

/** One row per strategy with bets in the source: unfiltered and filtered figures. */
export function strategyRows(bets: Bet[], source: Source, filters: Filters, basis: Basis): StrategyRow[] {
  const mine = bets.filter((b) => b.source === source);
  const ids = [...new Set(mine.map((b) => b.strategy))];
  return ids
    .map((id) => {
      const own = mine.filter((b) => b.strategy === id);
      const { name, tier } = strategyName(id);
      return {
        id,
        name,
        tier,
        all: aggregate(own, basis),
        filtered: aggregate(
          own.filter((b) => passes(b, filters)),
          basis
        )
      };
    })
    .sort((a, b) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier) || a.name.localeCompare(b.name));
}

export interface Grid {
  columns: string[];
  rows: { id: string; name: string; tier: Tier; cells: Figure[] }[];
  /** Cells with enough games to be judged: the number of looks the search bar allows for. */
  looks: number;
  bar: number;
}

/** Strategy × one dimension, every other filter applied. */
export function grid(bets: Bet[], source: Source, filters: Filters, basis: Basis, dimension: Dimension): Grid {
  const mine = bets.filter((b) => b.source === source && passes(b, filters, dimension));
  const columns = valuesOf(mine, dimension).filter((v) => filters[dimension].has(v));
  const ids = [...new Set(bets.filter((b) => b.source === source).map((b) => b.strategy))];
  const rows = ids
    .map((id) => {
      const own = mine.filter((b) => b.strategy === id);
      const { name, tier } = strategyName(id);
      return { id, name, tier, cells: columns.map((col) => aggregate(own.filter((b) => valueOf(b, dimension) === col), basis)) };
    })
    .sort((a, b) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier) || a.name.localeCompare(b.name));
  const looks = rows.reduce((n, r) => n + r.cells.filter((c) => c.games >= EARLY_GAMES).length, 0);
  return { columns, rows, looks, bar: searchBar(looks) };
}

export function cents(value: number | null, digits = 2): string {
  if (value === null) return "—";
  const amount = value * 100;
  const sign = amount > 0.00001 ? "+" : amount < -0.00001 ? "−" : "";
  return `${sign}${Math.abs(amount).toFixed(digits)}¢`;
}

export function usd(value: number | null): string {
  if (value === null) return "—";
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}$${Math.abs(value).toFixed(2)}`;
}

/** Filters to and from the address bar, so a combination can be bookmarked or shared. */
export function filtersToQuery(filters: Filters, all: Filters): URLSearchParams {
  const params = new URLSearchParams();
  for (const d of Object.keys(filters) as Dimension[]) {
    if (filters[d].size !== all[d].size) params.set(d, [...filters[d]].join(","));
  }
  return params;
}

export function filtersFromQuery(params: URLSearchParams | null, all: Filters): Filters {
  const out = { ...all };
  for (const d of Object.keys(all) as Dimension[]) {
    const raw = params?.get(d);
    if (raw === null || raw === undefined) continue;
    const wanted = raw.split(",").filter((v) => all[d].has(v));
    out[d] = new Set(wanted);
  }
  return out;
}

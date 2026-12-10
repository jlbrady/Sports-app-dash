import {
  createResearchClient,
  researchAuthHeaders,
  type ResearchClient
} from "@/lib/research/client";
import { BEST_STRATEGY_ID, venueParam, type Book } from "@/lib/research/books";
import type {
  BestVenueSummaryDto,
  ClosingLineReportDto,
  DemoTradeDto,
  HealthDto,
  ListEnvelope,
  MonitoringDto,
  ObservationDto,
  ObservationListItemDto,
  OpportunityDto,
  PerformancePointDto,
  PerformanceSummaryDto,
  MakerOrderReportDto,
  ResearchDataSource,
  ResearchExplorerDto,
  TradeClosingLineReportDto
} from "@/lib/research/types";
import type { ApiProbe, SystemHealthDto } from "@/lib/system/types";

/**
 * Single data-access boundary for the research section.
 *
 * Every page reads the live Python API. There is deliberately no synthetic fallback: a
 * fixture shown when the API is slow is indistinguishable from a result. When a request fails
 * the service returns the last successful response held by this server process, labelled
 * `stale` with the time it was fetched. With no previous response it returns
 * `unavailable` and `data: null`. Test fixtures live under `lib/research/fixtures` and are
 * used only by tests.
 */

export interface ResearchResult<T> {
  data: T | null;
  source: ResearchDataSource;
  /** Why the live request failed; null when `source` is `python-api`. */
  error: string | null;
  baseUrl: string;
  /** When the data shown was fetched from the API (now for live data, earlier for stale). */
  fetchedAt: string | null;
}

/** Public, read-only API. `RESEARCH_API_BASE_URL` (server-only) overrides it, e.g. locally. */
export const DEPLOYED_RESEARCH_API_BASE_URL = "https://162-243-122-231.sslip.io";
/** One request page; the API caps `limit` at 200. */
export const PAGE_SIZE = 200;
/** Upper bound on rows assembled from pages, protecting page weight if a table explodes. */
export const MAX_ROWS = 2_000;

export function researchBaseUrl() {
  return process.env.RESEARCH_API_BASE_URL || DEPLOYED_RESEARCH_API_BASE_URL;
}

/** Paper-trading reads are live-only; synthetic rows are not part of the product. */
export function getResearchEnvironment() {
  return "live";
}

function getClient(): ResearchClient {
  return createResearchClient(researchBaseUrl());
}

const lastGood = new Map<string, { data: unknown; fetchedAt: string }>();

/** Test hook: forget cached responses between cases. */
export function resetResearchCache() {
  lastGood.clear();
}

async function load<T>(
  key: string,
  label: string,
  fetcher: (client: ResearchClient) => Promise<T>
): Promise<ResearchResult<T>> {
  const client = getClient();

  try {
    const data = await fetcher(client);
    // A cached response reports when the API produced it, never the render time.
    const fetchedAt = client.oldestResponseAt() ?? new Date().toISOString();
    const staleReason = client.staleReason();
    if (staleReason) {
      // Only an old cached copy could be had: shown, but labelled as stale.
      return { data, source: "stale", error: `${label}: ${staleReason}`, baseUrl: client.baseUrl, fetchedAt };
    }
    lastGood.set(key, { data, fetchedAt });
    return { data, source: "python-api", error: null, baseUrl: client.baseUrl, fetchedAt };
  } catch (error) {
    const reason = `${label}: ${error instanceof Error ? error.message : "request failed"}`;
    const cached = lastGood.get(key);

    if (cached) {
      return {
        data: cached.data as T,
        source: "stale",
        error: reason,
        baseUrl: client.baseUrl,
        fetchedAt: cached.fetchedAt
      };
    }

    return { data: null, source: "unavailable", error: reason, baseUrl: client.baseUrl, fetchedAt: null };
  }
}

/**
 * Read every page of a list endpoint. The first page reports `total`; the remaining pages are
 * fetched in parallel. Counts must come from `total`, never from `items.length`.
 *
 * Pages are separate requests (and separately cached), so a row created between them can
 * shift the offsets. Rows are de-duplicated by `keyOf` (bug hunt H9: duplicates collided as
 * React keys and expanded the wrong row), keeping the first occurrence.
 */
export async function fetchAllPages<T>(
  fetchPage: (offset: number, limit: number) => Promise<ListEnvelope<T>>,
  maxRows = MAX_ROWS,
  keyOf?: (item: T) => string
): Promise<ListEnvelope<T>> {
  const first = await fetchPage(0, PAGE_SIZE);
  const wanted = Math.min(first.total, maxRows);
  const offsets: number[] = [];

  for (let offset = first.items.length; offset < wanted; offset += PAGE_SIZE) {
    offsets.push(offset);
  }

  const rest = await Promise.all(offsets.map((offset) => fetchPage(offset, PAGE_SIZE)));
  const all = [...first.items, ...rest.flatMap((page) => page.items)];
  const seen = new Set<string>();
  const unique = keyOf
    ? all.filter((item) => {
        const key = keyOf(item);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
    : all;
  const items = unique.slice(0, wanted);

  return { items, total: first.total, limit: items.length, offset: 0 };
}

export async function getActiveOpportunities(
  book: Book = "kalshi"
): Promise<ResearchResult<ListEnvelope<OpportunityDto>>> {
  return load(`opportunities:active:${book}`, "Active opportunities", (client) =>
    fetchAllPages(
      (offset, limit) =>
        client.getOpportunities({
          status: "active",
          environment: getResearchEnvironment(),
          venue: venueParam(book),
          limit,
          offset
        }),
      MAX_ROWS,
      (item) => item.opportunity_id
    )
  );
}

export async function getHistoricalOpportunities(
  book: Book = "kalshi"
): Promise<ResearchResult<ListEnvelope<OpportunityDto>>> {
  return load(`opportunities:history:${book}`, "Historical opportunities", (client) =>
    fetchAllPages(
      (offset, limit) =>
        client.getOpportunities({
          status: "expired,event_started,settled,invalidated",
          environment: getResearchEnvironment(),
          venue: venueParam(book),
          limit,
          offset
        }),
      // History grows without bound; the newest rows are what a person reviews.
      PAGE_SIZE * 2,
      (item) => item.opportunity_id
    )
  );
}

export async function getOpportunityDetail(opportunityId: string): Promise<ResearchResult<OpportunityDto>> {
  return load(`opportunity:${opportunityId}`, "Opportunity detail", (client) =>
    client.getOpportunity(opportunityId)
  );
}

export async function getOpportunityObservations(
  opportunityId: string
): Promise<ResearchResult<ObservationDto[]>> {
  return load(`opportunity-observations:${opportunityId}`, "Observation history", (client) =>
    client.getOpportunityObservations(opportunityId, { limit: PAGE_SIZE }).then((envelope) => envelope.items)
  );
}

/** The newest page only: the observation log grows by thousands of rows an hour. */
export async function getObservations(
  book: Book = "kalshi"
): Promise<ResearchResult<ListEnvelope<ObservationListItemDto>>> {
  return load(`observations:${book}`, "Observations", (client) =>
    client.getObservations({ environment: getResearchEnvironment(), venue: venueParam(book), limit: PAGE_SIZE })
  );
}

/**
 * Paper trades for a book. Kalshi: the Kalshi strategies ($10 taker, retired maker; the
 * unchanged default). Novig/ProphetX: the best-venue strategy's positions there (the only
 * strategy trading them). All books: every strategy, the best-venue one included.
 */
export async function getDemoTrades(book: Book = "kalshi"): Promise<ResearchResult<ListEnvelope<DemoTradeDto>>> {
  return load(`trades:${book}`, "Paper trades", (client) =>
    fetchAllPages(
      (offset, limit) =>
        client.getTrades({ environment: getResearchEnvironment(), venue: venueParam(book), limit, offset }),
      MAX_ROWS,
      (item) => item.demo_trade_id
    )
  );
}

/** Open paper trades on every book, for the home page (settled ones are never read here). */
export async function getOpenDemoTrades(): Promise<ResearchResult<ListEnvelope<DemoTradeDto>>> {
  return load("trades:open:all", "Open paper trades", (client) =>
    fetchAllPages(
      (offset, limit) =>
        client.getTrades({ status: "open", environment: getResearchEnvironment(), venue: venueParam("all"), limit, offset }),
      MAX_ROWS,
      (item) => item.demo_trade_id
    )
  );
}

/** The $10 best-venue paper strategy: per-book summary and its positions on every book. */
export async function getBestVenue(): Promise<
  ResearchResult<{ summary: BestVenueSummaryDto; trades: DemoTradeDto[] }>
> {
  return load("best-venue", "Best-venue strategy", async (client) => {
    const [summary, trades] = await Promise.all([
      client.getBestVenueSummary({ environment: getResearchEnvironment() }),
      fetchAllPages(
        (offset, limit) =>
          client.getTrades({
            environment: getResearchEnvironment(),
            venue: "all",
            strategy_id: BEST_STRATEGY_ID,
            limit,
            offset
          }),
        MAX_ROWS,
        (item) => item.demo_trade_id
      )
    ]);
    return { summary, trades: trades.items };
  });
}

export async function getPerformanceSummary(book: Book = "kalshi"): Promise<ResearchResult<PerformanceSummaryDto>> {
  return load(`performance:summary:${book}`, "Performance summary", (client) =>
    client.getPerformanceSummary({ environment: getResearchEnvironment(), venue: venueParam(book) })
  );
}

export async function getPerformanceSeries(book: Book = "kalshi"): Promise<ResearchResult<PerformancePointDto[]>> {
  return load(`performance:series:${book}`, "Performance series", (client) =>
    client.getPerformanceSeries({ bucket: "day", environment: getResearchEnvironment(), venue: venueParam(book) })
  );
}

export async function getHealth(): Promise<ResearchResult<HealthDto>> {
  return load("health", "Health", (client) => client.getHealth());
}

export async function getMonitoring(): Promise<ResearchResult<MonitoringDto>> {
  return load("monitoring", "Monitoring", (client) => client.getMonitoring());
}

/** Closing-line evidence (`clv-v1`): evidence about the method, never P&L. */
export async function getClosingLine(book: Book = "kalshi"): Promise<ResearchResult<ClosingLineReportDto>> {
  return load(`closing-line:${book}`, "Closing-line evidence", (client) =>
    client.getClosingLine({ environment: getResearchEnvironment(), venue: venueParam(book), limit: 100 })
  );
}

/** Closing-line value of the paper trades themselves (`clv-trades-v1`); evidence, not P&L. */
export async function getTradeClosingLine(book: Book = "kalshi"): Promise<ResearchResult<TradeClosingLineReportDto>> {
  return load(`closing-line:trades:${book}`, "Paper-trade closing-line value", (client) =>
    client.getTradeClosingLine({ environment: getResearchEnvironment(), venue: venueParam(book) })
  );
}

/** Every scored bet of every strategy, for the explorer (rebuilt at most every 10 min). */
export async function getResearchExplorer(): Promise<ResearchResult<ResearchExplorerDto>> {
  return load("research-explorer", "Research explorer", (client) =>
    client.getResearchExplorer({ environment: getResearchEnvironment() })
  );
}

/** Simulated resting orders of the maker paper strategy (counts only; limit 1 item). */
export async function getMakerOrders(): Promise<ResearchResult<MakerOrderReportDto>> {
  return load("maker-orders", "Maker orders", (client) =>
    client.getMakerOrders({ environment: getResearchEnvironment(), limit: 1 })
  );
}

/** End-to-end health judged by the backend (`/api/v1/system/health`). */
export async function getSystemHealth(): Promise<ResearchResult<SystemHealthDto>> {
  return load("system-health", "System health", (client) => client.getSystemHealth());
}

/**
 * The website's own request to the API, past every cache: can this server reach the research
 * API right now, and how fast? (Cached reads can look healthy while the API is down.)
 */
export async function probeResearchApi(timeoutMs = 8_000): Promise<ApiProbe> {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const checkedAt = new Date().toISOString();

  try {
    const response = await fetch(`${researchBaseUrl().replace(/\/$/, "")}/api/v1/health`, {
      cache: "no-store",
      headers: { accept: "application/json", ...researchAuthHeaders() },
      signal: controller.signal
    });
    const latencyMs = Date.now() - started;
    return {
      ok: response.ok,
      status: response.status,
      latencyMs,
      error: response.ok ? null : `responded ${response.status}`,
      checkedAt
    };
  } catch (error) {
    return {
      ok: false,
      status: null,
      latencyMs: null,
      error: error instanceof Error ? error.message : "request failed",
      checkedAt
    };
  } finally {
    clearTimeout(timer);
  }
}


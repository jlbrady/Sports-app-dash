import type {
  BestVenueSummaryDto,
  DemoTradeDto,
  HealthDto,
  ListEnvelope,
  ClosingLineReportDto,
  MonitoringDto,
  ObservationDto,
  ObservationListItemDto,
  OpportunityDto,
  PerformancePointDto,
  MakerOrderReportDto,
  PerformanceSummaryDto,
  ResearchExplorerDto,
  TradeClosingLineReportDto
} from "@/lib/research/types";
import type { SystemHealthDto } from "@/lib/system/types";

/**
 * Server-side client for the Python research API (contract v1).
 *
 * Only ever imported from server code (service.ts / server components): the base URL comes from
 * the server-only `RESEARCH_API_BASE_URL` env var and must never reach the browser.
 */

// Server-side reads only. A 200-row opportunity page can take several seconds while the
// runner is writing; 15 s tolerates a slow moment without hanging a render.
const DEFAULT_TIMEOUT_MS = 15_000;

/**
 * Responses are kept in Next's shared data cache for this long and then revalidated in the
 * background (stale-while-revalidate), so switching tabs renders from cache instead of
 * waiting on the API. The runner writes once a minute, so 15 s adds little staleness, and
 * each page reports the API's own response time, not the render time.
 */
export const RESEARCH_REVALIDATE_SECONDS = 15;

/**
 * A cached response older than this is re-fetched past the cache. Next's data cache serves a
 * stale entry while it revalidates in the background, and keeps serving it if revalidation
 * keeps failing: on 2026-11-18 the board showed 25-hour-old rows that way, as if live.
 */
export const RESEARCH_MAX_CACHED_AGE_MS = 120_000;

export class ResearchApiError extends Error {
  constructor(
    message: string,
    readonly status?: number
  ) {
    super(message);
    this.name = "ResearchApiError";
  }
}

export type QueryValue = string | number | boolean | undefined;

export function buildQuery(params: Record<string, QueryValue>) {
  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }

    search.set(key, String(value));
  }

  const query = search.toString();

  return query ? `?${query}` : "";
}

export function parseListEnvelope<T>(payload: unknown, label: string): ListEnvelope<T> {
  if (!payload || typeof payload !== "object") {
    throw new ResearchApiError(`${label}: expected a JSON object, received ${typeof payload}`);
  }

  const candidate = payload as Partial<ListEnvelope<T>>;

  if (!Array.isArray(candidate.items)) {
    throw new ResearchApiError(`${label}: response is missing the "items" array`);
  }

  if (typeof candidate.total !== "number" || typeof candidate.limit !== "number" || typeof candidate.offset !== "number") {
    throw new ResearchApiError(`${label}: response is missing total/limit/offset pagination fields`);
  }

  return {
    items: candidate.items,
    total: candidate.total,
    limit: candidate.limit,
    offset: candidate.offset
  };
}

export interface ResearchClient {
  baseUrl: string;
  /** Oldest API `Date` header seen by this client: when the data shown was produced. */
  oldestResponseAt(): string | null;
  /** Set when only an old cached copy could be had (a direct request failed). */
  staleReason(): string | null;
  getOpportunities(params?: {
    status?: string;
    sport?: string;
    league?: string;
    market_type?: string;
    is_live?: boolean;
    min_expected_value?: number;
    detected_after?: string;
    detected_before?: string;
    environment?: string;
    venue?: string;
    limit?: number;
    offset?: number;
  }): Promise<ListEnvelope<OpportunityDto>>;
  getOpportunity(opportunityId: string, params?: { observation_limit?: number; observation_offset?: number }): Promise<OpportunityDto>;
  getOpportunityObservations(
    opportunityId: string,
    params?: { limit?: number; offset?: number }
  ): Promise<ListEnvelope<ObservationDto>>;
  getObservations(params?: {
    scope?: "all" | "attached" | "census";
    decision?: string;
    research_decision?: string;
    source?: string;
    selection?: string;
    sport?: string;
    league?: string;
    observed_after?: string;
    observed_before?: string;
    environment?: string;
    venue?: string;
    limit?: number;
    offset?: number;
  }): Promise<ListEnvelope<ObservationListItemDto>>;
  getTrades(params?: {
    status?: string;
    sport?: string;
    event_id?: string;
    opened_after?: string;
    opened_before?: string;
    environment?: string;
    venue?: string;
    strategy_id?: string;
    limit?: number;
    offset?: number;
  }): Promise<ListEnvelope<DemoTradeDto>>;
  getPerformanceSummary(params?: { strategy_id?: string; environment?: string; venue?: string }): Promise<PerformanceSummaryDto>;
  getPerformanceSeries(params?: { strategy_id?: string; environment?: string; venue?: string; since?: string; bucket?: "day" | "hour" }): Promise<PerformancePointDto[]>;
  getHealth(): Promise<HealthDto>;
  getMonitoring(): Promise<MonitoringDto>;
  getSystemHealth(): Promise<SystemHealthDto>;
  getClosingLine(params?: { environment?: string; venue?: string; limit?: number }): Promise<ClosingLineReportDto>;
  getTradeClosingLine(params?: { environment?: string; venue?: string; strategy_id?: string }): Promise<TradeClosingLineReportDto>;
  getResearchExplorer(params?: { environment?: string }): Promise<ResearchExplorerDto>;
  getBestVenueSummary(params?: { environment?: string }): Promise<BestVenueSummaryDto>;
  getMakerOrders(params?: { environment?: string; limit?: number }): Promise<MakerOrderReportDto>;
}

/**
 * Server-only header proving the request comes from this website, sent when RESEARCH_API_TOKEN
 * is set (the backend enforces it when API_ACCESS_TOKEN is set; docs/SAFETY.md in the backend).
 */
export function researchAuthHeaders(): Record<string, string> {
  const token = process.env.RESEARCH_API_TOKEN?.trim();
  return token ? { "x-research-token": token } : {};
}

export function createResearchClient(baseUrl: string, timeoutMs = DEFAULT_TIMEOUT_MS): ResearchClient {
  const normalizedBase = baseUrl.replace(/\/$/, "");
  let oldestResponseMs: number | null = null;
  let staleReason: string | null = null;

  /** One retry for a transient gateway error or dropped connection (e.g. an API restart). */
  async function request<T>(path: string, query: Record<string, QueryValue> = {}): Promise<T> {
    try {
      return await attempt<T>(path, query);
    } catch (error) {
      const retryable =
        error instanceof ResearchApiError &&
        (error.status === undefined || [502, 503, 504].includes(error.status)) &&
        !/aborted/i.test(error.message);

      if (!retryable) {
        throw error;
      }

      await new Promise((resolve) => setTimeout(resolve, 500));
      return attempt<T>(path, query);
    }
  }

  async function attempt<T>(path: string, query: Record<string, QueryValue> = {}): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const url = `${normalizedBase}${path}${buildQuery(query)}`;
      const response = await fetch(url, {
        headers: { accept: "application/json", ...researchAuthHeaders() },
        next: { revalidate: RESEARCH_REVALIDATE_SECONDS },
        signal: controller.signal
      });

      if (!response.ok) {
        throw new ResearchApiError(`${path} responded ${response.status}`, response.status);
      }

      let produced = Date.parse(response.headers?.get?.("date") ?? "");
      let body: unknown;
      if (Number.isFinite(produced) && Date.now() - produced > RESEARCH_MAX_CACHED_AGE_MS) {
        body = await response.json(); // the old copy, held in case the direct request fails
        // The cache handed back an old copy: ask the API directly. If that fails too, keep the
        // old copy but report it as stale, never as live.
        try {
          const direct = await fetch(url, {
            cache: "no-store",
            headers: { accept: "application/json", ...researchAuthHeaders() },
            signal: controller.signal
          });
          if (!direct.ok) {
            throw new ResearchApiError(`${path} responded ${direct.status}`, direct.status);
          }
          body = await direct.json();
          produced = Date.parse(direct.headers?.get?.("date") ?? "") || Date.now();
        } catch (error) {
          const reason = error instanceof Error ? error.message : "request failed";
          staleReason ??= `${path}: served a cached copy; a direct request failed (${reason})`;
        }
      }

      if (Number.isFinite(produced)) {
        oldestResponseMs = oldestResponseMs === null ? produced : Math.min(oldestResponseMs, produced);
      }

      return (body !== undefined ? body : await response.json()) as T;
    } catch (error) {
      if (error instanceof ResearchApiError) {
        throw error;
      }

      const reason = error instanceof Error ? error.message : "request failed";

      throw new ResearchApiError(`${path} failed: ${reason}`);
    } finally {
      clearTimeout(timeout);
    }
  }

  return {
    baseUrl: normalizedBase,
    staleReason() {
      return staleReason;
    },
    oldestResponseAt() {
      return oldestResponseMs === null ? null : new Date(oldestResponseMs).toISOString();
    },
    async getOpportunities(params = {}) {
      return parseListEnvelope<OpportunityDto>(
        await request("/api/v1/opportunities", params),
        "GET /api/v1/opportunities"
      );
    },
    async getOpportunity(opportunityId, params = {}) {
      return request<OpportunityDto>(
        `/api/v1/opportunities/${encodeURIComponent(opportunityId)}`,
        params
      );
    },
    async getOpportunityObservations(opportunityId, params = {}) {
      return parseListEnvelope<ObservationDto>(
        await request(
          `/api/v1/opportunities/${encodeURIComponent(opportunityId)}/observations`,
          params
        ),
        `GET /api/v1/opportunities/${opportunityId}/observations`
      );
    },
    async getObservations(params = {}) {
      return parseListEnvelope<ObservationListItemDto>(
        await request("/api/v1/observations", params),
        "GET /api/v1/observations"
      );
    },
    async getTrades(params = {}) {
      return parseListEnvelope<DemoTradeDto>(await request("/api/v1/trades", params), "GET /api/v1/trades");
    },
    async getPerformanceSummary(params = {}) {
      return request<PerformanceSummaryDto>("/api/v1/performance/summary", params);
    },
    async getPerformanceSeries(params = {}) {
      const payload = await request<PerformancePointDto[] | { items?: PerformancePointDto[] }>(
        "/api/v1/performance/series",
        params
      );

      if (Array.isArray(payload)) {
        return payload;
      }

      // The contract does not fix the series envelope shape; accept a bare array or { items }.
      if (Array.isArray(payload.items)) {
        return payload.items;
      }

      throw new ResearchApiError("GET /api/v1/performance/series: expected an array of points");
    },
    async getHealth() {
      return request<HealthDto>("/api/v1/health");
    },
    async getMonitoring() {
      return request<MonitoringDto>("/api/v1/monitoring");
    },
    async getSystemHealth() {
      return request<SystemHealthDto>("/api/v1/system/health");
    },
    async getClosingLine(params = {}) {
      return request<ClosingLineReportDto>("/api/v1/evaluation/closing-line", params);
    },
    async getTradeClosingLine(params = {}) {
      return request<TradeClosingLineReportDto>("/api/v1/evaluation/closing-line/trades", params);
    },
    async getResearchExplorer(params = {}) {
      return request<ResearchExplorerDto>("/api/v1/research/explorer", params);
    },
    async getBestVenueSummary(params = {}) {
      return request<BestVenueSummaryDto>("/api/v1/paper/best/summary", params);
    },
    async getMakerOrders(params = {}) {
      return request<MakerOrderReportDto>("/api/v1/paper/maker/orders", params);
    }
  };
}

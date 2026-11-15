import type {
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
  TradeClosingLineReportDto
} from "@/lib/research/types";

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
    limit?: number;
    offset?: number;
  }): Promise<ListEnvelope<DemoTradeDto>>;
  getPerformanceSummary(params?: { strategy_id?: string; environment?: string }): Promise<PerformanceSummaryDto>;
  getPerformanceSeries(params?: { strategy_id?: string; environment?: string; since?: string; bucket?: "day" | "hour" }): Promise<PerformancePointDto[]>;
  getHealth(): Promise<HealthDto>;
  getMonitoring(): Promise<MonitoringDto>;
  getClosingLine(params?: { environment?: string; limit?: number }): Promise<ClosingLineReportDto>;
  getTradeClosingLine(params?: { environment?: string }): Promise<TradeClosingLineReportDto>;
  getMakerOrders(params?: { environment?: string; limit?: number }): Promise<MakerOrderReportDto>;
}

export function createResearchClient(baseUrl: string, timeoutMs = DEFAULT_TIMEOUT_MS): ResearchClient {
  const normalizedBase = baseUrl.replace(/\/$/, "");
  let oldestResponseMs: number | null = null;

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
      const response = await fetch(`${normalizedBase}${path}${buildQuery(query)}`, {
        headers: { accept: "application/json" },
        next: { revalidate: RESEARCH_REVALIDATE_SECONDS },
        signal: controller.signal
      });

      if (!response.ok) {
        throw new ResearchApiError(`${path} responded ${response.status}`, response.status);
      }

      const produced = Date.parse(response.headers?.get?.("date") ?? "");
      if (Number.isFinite(produced)) {
        oldestResponseMs = oldestResponseMs === null ? produced : Math.min(oldestResponseMs, produced);
      }

      return (await response.json()) as T;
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
    async getClosingLine(params = {}) {
      return request<ClosingLineReportDto>("/api/v1/evaluation/closing-line", params);
    },
    async getTradeClosingLine(params = {}) {
      return request<TradeClosingLineReportDto>("/api/v1/evaluation/closing-line/trades", params);
    },
    async getMakerOrders(params = {}) {
      return request<MakerOrderReportDto>("/api/v1/paper/maker/orders", params);
    }
  };
}

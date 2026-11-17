import { createServer, type Server } from "node:http";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { buildQuery, createResearchClient, parseListEnvelope, ResearchApiError } from "@/lib/research/client";
import {
  fixtureOpportunities,
  fixtureObservationItems,
  fixtureOpportunityObservations
} from "@/lib/research/fixtures";
import {
  DEPLOYED_RESEARCH_API_BASE_URL,
  fetchAllPages,
  getActiveOpportunities,
  getObservations,
  getOpportunityObservations,
  getPerformanceSeries,
  researchBaseUrl,
  resetResearchCache
} from "@/lib/research/service";

const originalBaseUrl = process.env.RESEARCH_API_BASE_URL;

describe("research API client", () => {
  it("builds queries and validates the list envelope", () => {
    expect(buildQuery({ status: "active", limit: 50, sport: undefined, league: "" })).toBe(
      "?status=active&limit=50"
    );
    expect(() => parseListEnvelope({ items: [] }, "test")).toThrow(ResearchApiError);
    expect(parseListEnvelope({ items: [], total: 0, limit: 50, offset: 0 }, "test")).toEqual({
      items: [],
      total: 0,
      limit: 50,
      offset: 0
    });
  });

  it("surfaces non-OK responses as ResearchApiError", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response("nope", { status: 503, statusText: "Service Unavailable" })) as typeof fetch;

    try {
      const client = createResearchClient("http://127.0.0.1:9");
      await expect(client.getOpportunities()).rejects.toThrow(/503/);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

let failOpportunities = false;

describe("pagination", () => {
  it("fetches every page and reports the envelope total, not one page's length", async () => {
    const all = Array.from({ length: 450 }, (_, index) => index);
    const calls: number[] = [];
    const result = await fetchAllPages(async (offset, limit) => {
      calls.push(offset);
      return { items: all.slice(offset, offset + limit), total: all.length, limit, offset };
    });

    expect(result.total).toBe(450);
    expect(result.items).toHaveLength(450);
    expect(calls.sort((a, b) => a - b)).toEqual([0, 200, 400]);
  });

  it("caps rows assembled from pages but keeps the true total", async () => {
    const result = await fetchAllPages(
      async (offset, limit) => ({
        items: Array.from({ length: limit }, (_, index) => offset + index),
        total: 5_000,
        limit,
        offset
      }),
      400
    );

    expect(result.total).toBe(5_000);
    expect(result.items).toHaveLength(400);
  });

  it("drops a row repeated across pages when a new row shifts the offsets (H9)", async () => {
    // page 0 is read before a new row is inserted at the top; page 1 after, so row 199 repeats
    const before = Array.from({ length: 250 }, (_, index) => `r${index}`);
    const after = ["new", ...before];
    const result = await fetchAllPages(
      async (offset, limit) => {
        const rows = offset === 0 ? before : after;
        return { items: rows.slice(offset, offset + limit), total: rows.length, limit, offset };
      },
      undefined,
      (item) => item
    );

    expect(new Set(result.items).size).toBe(result.items.length);
    expect(result.items).toHaveLength(250);
  });
});

describe("research service seam", () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    server = createServer((request, response) => {
      const url = new URL(request.url ?? "/", "http://127.0.0.1");
      response.setHeader("content-type", "application/json");

      if (url.pathname === "/api/v1/opportunities") {
        if (failOpportunities) {
          response.statusCode = 503;
          response.end(JSON.stringify({ detail: "down" }));
          return;
        }
        const active = fixtureOpportunities.filter((item) => item.status === "active");
        response.end(
          JSON.stringify({
            items: active,
            total: active.length,
            limit: Number(url.searchParams.get("limit") ?? 50),
            offset: Number(url.searchParams.get("offset") ?? 0)
          })
        );
        return;
      }

      if (url.pathname === "/api/v1/observations") {
        response.end(
          JSON.stringify({
            items: fixtureObservationItems,
            total: fixtureObservationItems.length,
            limit: 200,
            offset: 0
          })
        );
        return;
      }

      if (/^\/api\/v1\/opportunities\/[^/]+\/observations$/.test(url.pathname)) {
        response.end(
          JSON.stringify({
            items: fixtureOpportunityObservations,
            total: fixtureOpportunityObservations.length,
            limit: 200,
            offset: 0
          })
        );
        return;
      }

      if (url.pathname === "/api/v1/performance/series") {
        response.end(
          JSON.stringify({
            items: [
              {
                bucket_start: "2026-09-18T00:00:00Z",
                realized_net_pnl: 12.5, incremental_net_pnl: 12.5,
                cumulative_realized_net_pnl: 12.5,
                trades_closed: 1
              }
            ]
          })
        );
        return;
      }

      response.statusCode = 404;
      response.end(JSON.stringify({ detail: "not found" }));
    });

    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    baseUrl = `http://127.0.0.1:${typeof address === "object" && address ? address.port : 0}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  afterEach(() => {
    if (originalBaseUrl === undefined) {
      delete process.env.RESEARCH_API_BASE_URL;
    } else {
      process.env.RESEARCH_API_BASE_URL = originalBaseUrl;
    }
  });

  it("always targets the live API, defaulting to the deployed read-only URL", () => {
    delete process.env.RESEARCH_API_BASE_URL;

    expect(researchBaseUrl()).toBe(DEPLOYED_RESEARCH_API_BASE_URL);
  });

  it("reads the getters from the configured API", async () => {
    process.env.RESEARCH_API_BASE_URL = baseUrl;
    resetResearchCache();

    const opportunities = await getActiveOpportunities();
    const series = await getPerformanceSeries();
    const census = await getObservations();
    const historyObservations = await getOpportunityObservations(
      fixtureOpportunityObservations[0]?.opportunity_id ?? "missing"
    );

    expect(opportunities.source).toBe("python-api");
    expect(opportunities.error).toBeNull();
    expect(opportunities.data?.total).toBe(opportunities.data?.items.length);
    expect(series.data?.[0]?.cumulative_realized_net_pnl).toBe(12.5);
    expect(census.data?.items).toHaveLength(9);
    expect(historyObservations.data).toHaveLength(3);
  });

  it("serves the last good response as stale when the API fails, never fixtures", async () => {
    process.env.RESEARCH_API_BASE_URL = baseUrl;
    resetResearchCache();
    const live = await getActiveOpportunities();

    failOpportunities = true;
    try {
      const stale = await getActiveOpportunities();

      expect(stale.source).toBe("stale");
      expect(stale.error).toMatch(/Active opportunities/);
      expect(stale.data).toEqual(live.data);
      expect(stale.fetchedAt).toBe(live.fetchedAt);
    } finally {
      failOpportunities = false;
    }
  });

  it("returns no data, not placeholder data, when nothing was ever loaded", async () => {
    process.env.RESEARCH_API_BASE_URL = "http://127.0.0.1:9";
    resetResearchCache();

    const result = await getActiveOpportunities();

    expect(result.source).toBe("unavailable");
    expect(result.data).toBeNull();
    expect(result.error).toMatch(/Active opportunities/);
  });
});

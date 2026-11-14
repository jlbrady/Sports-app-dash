import { createServer, type Server } from "node:http";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { buildQuery, createResearchClient, parseListEnvelope, ResearchApiError } from "@/lib/research/client";
import {
  fixtureOpportunities,
  fixtureObservationItems,
  fixtureOpportunityObservations
} from "@/lib/research/fixtures";
import {
  getActiveOpportunities,
  getObservations,
  getOpportunityObservations,
  getPerformanceSeries,
  getResearchDataSource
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

describe("research service seam", () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    server = createServer((request, response) => {
      const url = new URL(request.url ?? "/", "http://127.0.0.1");
      response.setHeader("content-type", "application/json");

      if (url.pathname === "/api/v1/opportunities") {
        response.end(
          JSON.stringify({
            items: fixtureOpportunities.filter((item) => item.status === "active"),
            total: 4,
            limit: 50,
            offset: 0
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

  it("uses fixtures when RESEARCH_API_BASE_URL is unset", async () => {
    delete process.env.RESEARCH_API_BASE_URL;

    expect(getResearchDataSource()).toBe("fixtures");

    const result = await getActiveOpportunities();
    const census = await getObservations();
    const historyObservations = await getOpportunityObservations(
      fixtureOpportunityObservations[0]?.opportunity_id ?? "missing"
    );

    expect(result.source).toBe("fixtures");
    expect(result.error).toBeNull();
    expect(result.data.every((item) => item.status === "active")).toBe(true);
    expect(census.source).toBe("fixtures");
    expect(census.data).toHaveLength(9);
    expect(historyObservations.source).toBe("fixtures");
    expect(historyObservations.data).toHaveLength(3);
  });

  it("uses the read-only HTTPS API on Vercel when no environment override is set", () => {
    const originalVercel = process.env.VERCEL;
    delete process.env.RESEARCH_API_BASE_URL;
    process.env.VERCEL = "1";

    try {
      expect(getResearchDataSource()).toBe("python-api");
    } finally {
      if (originalVercel === undefined) {
        delete process.env.VERCEL;
      } else {
        process.env.VERCEL = originalVercel;
      }
    }
  });

  it("reads the same getters from a live API when the base URL is set", async () => {
    process.env.RESEARCH_API_BASE_URL = baseUrl;

    expect(getResearchDataSource()).toBe("python-api");

    const opportunities = await getActiveOpportunities();
    const series = await getPerformanceSeries();
    const census = await getObservations();
    const historyObservations = await getOpportunityObservations(
      fixtureOpportunityObservations[0]?.opportunity_id ?? "missing"
    );

    expect(opportunities.source).toBe("python-api");
    expect(opportunities.error).toBeNull();
    expect(opportunities.data).toHaveLength(4);
    expect(series.source).toBe("python-api");
    expect(series.data[0]?.cumulative_realized_net_pnl).toBe(12.5);
    expect(census.source).toBe("python-api");
    expect(census.data).toHaveLength(9);
    expect(historyObservations.source).toBe("python-api");
    expect(historyObservations.data).toHaveLength(3);
  });

  it("falls back to fixtures and reports the error when the API is unreachable", async () => {
    process.env.RESEARCH_API_BASE_URL = "http://127.0.0.1:9";

    const result = await getActiveOpportunities();

    expect(result.source).toBe("fixtures");
    expect(result.error).toMatch(/Active opportunities/);
    expect(result.data.length).toBeGreaterThan(0);
  });
});

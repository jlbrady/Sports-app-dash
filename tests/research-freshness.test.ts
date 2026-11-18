import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const refresh = vi.hoisted(() => ({ pending: false }));
vi.mock("@/components/research/research-auto-refresh", () => ({
  RESEARCH_REFRESH_MS: 30_000,
  useResearchRefresh: () => ({ pending: refresh.pending, nextAt: Date.now() + 12_000, refresh: () => {} })
}));

import { KpiRow } from "@/components/research/kpi-row";
import { LiveStatus } from "@/components/research/live-status";
import { TradesTable } from "@/components/research/trades-table";
import { toRealizedPnlKpi, worstSource } from "@/lib/research/adapter";
import { createResearchClient } from "@/lib/research/client";
import { friendlyError, pageFreshness, type SourceStatus } from "@/lib/research/freshness";

const ok = { status: "ok", schema_version: "x", data_environment: "live" } as const;
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
const fresh = (label: string): SourceStatus => ({ label, source: "python-api", fetchedAt: ago(5_000), error: null });
const HOURS_25 = 25 * 3600_000 + 43 * 60_000;

afterEach(() => {
  refresh.pending = false;
});

/** Bug hunt M8 and the 2026-11-18 outage: freshness reaches the page, not only "the API answered". */
describe("research freshness", () => {
  it("rates a page by its least fresh source", () => {
    expect(worstSource("python-api", "python-api")).toBe("python-api");
    expect(worstSource("python-api", "stale")).toBe("stale");
    expect(worstSource("stale", "unavailable", "python-api")).toBe("unavailable");
  });

  it("labels a stale realized P&L instead of showing it as a live positive", () => {
    const kpi = toRealizedPnlKpi({ realizedNetPnl: 12.34, closedTrades: 3, source: "stale" });
    expect(kpi.value).toBe("+$12.34");
    expect(kpi.tone).toBe("warning");
    expect(kpi.detail).toMatch(/not responding/);
  });

  it("is Delayed when any source is old, even though every request succeeded and health is ok", () => {
    // The outage: a cache served 25-hour-old opportunities as a successful response.
    const old: SourceStatus = { label: "opportunities", source: "python-api", fetchedAt: ago(HOURS_25), error: null };
    const result = pageFreshness([old, fresh("performance summary")], ok, Date.now());

    expect(result.state).toBe("delayed");
    expect(result.headline).toBe("Showing data from 25h 43m ago");
    expect(result.details[0]).toMatchObject({ label: "opportunities", delayed: true, age: "25h 43m old" });
    expect(result.details[1].delayed).toBe(false);

    const markup = renderToStaticMarkup(createElement(LiveStatus, { sources: [old, fresh("x")], health: ok }));
    expect(markup).not.toContain(">Live<");
    expect(markup).toContain("Delayed");
    expect(markup).toContain("Showing data from 25h 43m ago");
    expect(markup).toContain("Updated 25h 43m ago");
  });

  it("is Delayed on a stale fallback and Offline only when nothing could be reached", () => {
    const stale: SourceStatus = {
      label: "opportunities",
      source: "stale",
      fetchedAt: ago(30_000),
      error: "Active opportunities: /api/v1/opportunities failed: This operation was aborted"
    };
    expect(pageFreshness([stale, fresh("health")], ok, Date.now()).state).toBe("delayed");

    const down: SourceStatus = { label: "opportunities", source: "unavailable", fetchedAt: null, error: "fetch failed" };
    const offline = pageFreshness([down, { ...down, label: "health" }], null, Date.now());
    expect(offline.state).toBe("offline");
    expect(offline.headline).toBe("Can't reach the research server");
  });

  it("does not show Live when the backend reports degraded health, and lists its reasons", () => {
    const markup = renderToStaticMarkup(
      createElement(LiveStatus, {
        sources: [fresh("opportunities")],
        health: { ...ok, status: "degraded", degraded_reasons: ["no new observation for 1800 s"] }
      })
    );
    expect(markup).not.toContain(">Live<");
    expect(markup).toContain("Delayed");
    expect(markup).toContain("Market data isn&#x27;t updating");
    expect(markup).toContain("no new observation for 1800 s");
  });

  it("shows Live with a countdown for a healthy page, and a spinner while a refresh is pending", () => {
    const live = renderToStaticMarkup(createElement(LiveStatus, { sources: [fresh("opportunities")], health: ok }));
    expect(live).toContain(">Live<");
    expect(live).toContain("next in 12 s");
    expect(live).not.toContain("Refreshing");

    refresh.pending = true;
    const pending = renderToStaticMarkup(createElement(LiveStatus, { sources: [fresh("opportunities")], health: ok }));
    expect(pending).toContain('aria-label="Refreshing"');
    expect(pending).toContain("Refreshing…");
  });

  it("maps raw errors to plain language", () => {
    expect(friendlyError("/api/v1/opportunities failed: This operation was aborted")).toBe(
      "The research server is slow to respond"
    );
    expect(friendlyError("/api/v1/health responded 504")).toBe("The research server is slow to respond");
    expect(friendlyError("/api/v1/health failed: fetch failed")).toBe("Can't reach the research server");
    expect(friendlyError("no new observation for 900 s")).toBe("Market data isn't updating");
  });
});

describe("panel notices", () => {
  const late: SourceStatus = {
    label: "performance summary",
    source: "stale",
    fetchedAt: ago(HOURS_25),
    error: "Performance summary: /api/v1/performance/summary responded 504"
  };

  it("keeps a late panel's numbers on screen, muted and dated", () => {
    const markup = renderToStaticMarkup(
      createElement(KpiRow, {
        freshness: late,
        items: [
          { label: "Open positions", value: "28", detail: "simulated" },
          { label: "Markets tracked", value: "311", detail: "x", freshness: fresh("opportunities") }
        ]
      })
    );
    expect(markup).toContain(">28<");
    expect(markup).toContain("As of 25h 43m ago");
    expect(markup.match(/As of/g)).toHaveLength(1); // the fresh card is not marked
  });

  it("shows a notice at the top of the panel and nothing once it is fresh", () => {
    const trades = { label: "paper trades", source: late.source, fetchedAt: late.fetchedAt, error: late.error };
    const markup = renderToStaticMarkup(createElement(TradesTable, { trades: [], freshness: trades }));
    expect(markup).toContain("Couldn&#x27;t refresh paper trades. Showing the last good copy from 25h 43m ago.");
    expect(markup).toContain("Retrying automatically");
    expect(markup).toContain("Open positions (0)");

    const ok = renderToStaticMarkup(createElement(TradesTable, { trades: [], freshness: fresh("paper trades") }));
    expect(ok).not.toContain("Couldn&#x27;t");
  });
});

describe("old cached copies", () => {
  const original = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = original;
  });

  function respond(body: unknown, dateMsAgo: number) {
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { "content-type": "application/json", date: new Date(Date.now() - dateMsAgo).toUTCString() }
    });
  }

  it("re-fetches past the cache when it hands back a copy older than two minutes", async () => {
    const calls: (RequestInit | undefined)[] = [];
    globalThis.fetch = (async (_url: string, init?: RequestInit) => {
      calls.push(init);
      return calls.length === 1 ? respond({ status: "old" }, HOURS_25) : respond({ status: "new" }, 0);
    }) as typeof fetch;

    const client = createResearchClient("http://api.test");
    const health = await client.getHealth();

    expect(health).toMatchObject({ status: "new" });
    expect(calls[1]?.cache).toBe("no-store");
    expect(client.staleReason()).toBeNull();
    expect(Date.now() - Date.parse(client.oldestResponseAt() ?? "")).toBeLessThan(60_000);
  });

  it("keeps the old copy but reports it as stale when the direct request fails", async () => {
    let call = 0;
    globalThis.fetch = (async () => {
      call += 1;
      if (call === 1) return respond({ status: "old" }, HOURS_25);
      return new Response("gateway timeout", { status: 504 });
    }) as typeof fetch;

    const client = createResearchClient("http://api.test");
    const health = await client.getHealth();

    expect(health).toMatchObject({ status: "old" });
    expect(client.staleReason()).toMatch(/cached copy.*504/);
  });
});

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { LiveStatus } from "@/components/research/live-status";
import { toRealizedPnlKpi, worstSource } from "@/lib/research/adapter";

/** Bug hunt M8: freshness must reach the page, not only whether the API answered. */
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

  it("does not show Live when the backend reports degraded health", () => {
    const markup = renderToStaticMarkup(
      createElement(LiveStatus, {
        source: "python-api",
        fetchedAt: new Date().toISOString(),
        health: {
          status: "degraded",
          schema_version: "x",
          data_environment: "live",
          degraded_reasons: ["no new observation for 1800 s"]
        }
      })
    );
    expect(markup).not.toContain(">Live<");
    expect(markup).toContain("Data not advancing");
    expect(markup).toContain("no new observation for 1800 s");
  });

  it("still shows Live for a healthy backend", () => {
    const markup = renderToStaticMarkup(
      createElement(LiveStatus, {
        source: "python-api",
        fetchedAt: new Date().toISOString(),
        health: { status: "ok", schema_version: "x", data_environment: "live" }
      })
    );
    expect(markup).toContain(">Live<");
  });
});

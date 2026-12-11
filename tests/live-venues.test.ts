import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ViewerProvider } from "@/components/viewer";
import { LiveView } from "@/components/live/live-dashboard";
import type { LiveMultiVenueDto } from "@/lib/live/types";
import {
  booksOn,
  canSwitchOn,
  contractLabel,
  eventLabel,
  filledLabel,
  hasBookSwitches,
  orderStatusLabel,
  refusedForLocation,
  strategyLabel,
  venueAlerts,
  venueLabel,
  venueState
} from "@/lib/live/view";

import { armedStatus, liveOrder, liveStatus } from "./live-fixtures";

function multi(overrides: Partial<LiveMultiVenueDto> = {}): LiveMultiVenueDto {
  return {
    active: true,
    mirror_strategy: "ssd-paper-ev-best",
    version: "live-best-0.2.0",
    venues: {
      kalshi: { in_live_venues: true, client_ready: true, trading: true, problem: null },
      novig: {
        in_live_venues: true,
        client_ready: true,
        trading: false,
        problem: "paused until 2026-12-05T18:30:00+00:00: Novig's location check failed (451): open the Novig app"
      },
      prophetx: { in_live_venues: false, client_ready: true, trading: false, problem: null }
    },
    counters: { orders_filled: 4, unknown_found: 1, regraded: 1 },
    last_error: null,
    ...overrides
  };
}

describe("multi-venue view helpers", () => {
  it("labels books, with old rows as Kalshi", () => {
    expect(venueLabel(undefined)).toBe("Kalshi");
    expect(venueLabel("novig")).toBe("Novig");
    expect(venueLabel("prophetx")).toBe("ProphetX");
  });

  it("shows Novig/ProphetX selections without a YES/NO side", () => {
    expect(contractLabel({ selection: "HOME", contract_side: "outcome" })).toBe("HOME");
    expect(contractLabel({ selection: "HOME", contract_side: "no" })).toBe("HOME (NO)");
  });

  it("formats ProphetX's fractional contracts", () => {
    expect(filledLabel({ filled_count: "2.05", requested_count: "2.05" })).toBe("2.05/2.05");
    expect(filledLabel({ filled_count: "2", requested_count: "2" })).toBe("2/2");
  });

  it("reads each book's state from the executor's report", () => {
    const status = liveStatus({ multi_venue: multi() });
    expect(venueState(status, "kalshi").state).toBe("trading");
    expect(venueState(status, "novig")).toMatchObject({ state: "paused" });
    expect(venueState(status, "prophetx")).toMatchObject({ state: "off" });
    expect(venueState(status, "prophetx").detail).toContain("key ready");
    expect(strategyLabel(status)).toContain("Best price");
  });

  it("treats an older backend as Kalshi only", () => {
    const status = liveStatus();
    expect(venueState(status, "kalshi").state).toBe("trading");
    expect(venueState(status, "novig").state).toBe("off");
    expect(strategyLabel(status)).toContain("Kalshi only");
  });
});

describe("Live page books", () => {
  it("shows each book, its state, totals and the Book column", () => {
    const status = armedStatus({
      multi_venue: multi(),
      totals: {
        settled_positions: 2,
        net_pnl: "0.52",
        by_venue: {
          kalshi: { orders: 3, open: 1, settled: 1, net_pnl: "0.30", regraded: 0 },
          novig: { orders: 2, open: 0, settled: 1, net_pnl: "0.22", regraded: 1 },
          prophetx: { orders: 0, open: 0, settled: 0, net_pnl: "0.00", regraded: 0 }
        }
      },
      recent_orders: [
        liveOrder({
          venue: "novig",
          contract_side: "outcome",
          corrections: [
            {
              at: "2026-12-06T10:00:00Z",
              from: { result: "loss", payout: "0", net_pnl: "-0.98" },
              to: { result: "win", payout: "2", net_pnl: "1.02" }
            }
          ]
        })
      ]
    });
    const html = renderToStaticMarkup(createElement(LiveView, { status, error: null }));
    expect(html).toContain("Books");
    expect(html).toContain("Best price across books");
    expect(html).toContain("Paused");
    expect(html).toContain("open the Novig app");
    expect(html).toContain("1 re-graded");
    expect(html).toContain("Re-graded ×1");
    expect(html).toContain(">Book<");
    expect(html).toContain("Novig");
    expect(html).toContain("1 unclear orders found");
  });
});

describe("book switches", () => {
  function switched(on: Record<string, boolean>, extra: Partial<Record<string, Record<string, unknown>>> = {}) {
    const base = multi();
    const venues = Object.fromEntries(
      Object.entries(base.venues).map(([k, v]) => [
        k,
        { ...v, switched_on: on[k] ?? false, can_switch_on: v.in_live_venues && v.client_ready, ...(extra[k] ?? {}) }
      ])
    );
    return armedStatus({ multi_venue: { ...base, venues } });
  }

  it("an OFF book says it gets no real money, or why it cannot be switched on", () => {
    const status = switched(
      { kalshi: true },
      { prophetx: { problem: "not allowed on the server: add prophetx to LIVE_VENUES" } }
    );
    expect(venueState(status, "novig")).toMatchObject({ state: "off", detail: "switched off: gets no real money" });
    expect(venueState(status, "prophetx").detail).toContain("LIVE_VENUES");
    expect(canSwitchOn(status, "novig")).toBe(true);
    expect(canSwitchOn(status, "prophetx")).toBe(false);
    expect(booksOn(status)).toEqual(["kalshi"]);
  });

  it("an ON book that cannot trade says why", () => {
    const status = switched({ kalshi: true, novig: true });
    expect(venueState(status, "novig").state).toBe("paused");
    expect(venueState(status, "kalshi").state).toBe("trading");
  });

  it("older backends show no switches", () => {
    expect(hasBookSwitches(liveStatus({ multi_venue: multi() }))).toBe(false);
    expect(canSwitchOn(liveStatus({ multi_venue: multi() }), "kalshi")).toBe(false);
    const html = renderToStaticMarkup(createElement(LiveView, { status: liveStatus({ multi_venue: multi() }), error: null }));
    expect(html).not.toContain("real money\"");
  });

  it("renders one switch per book; OFF books the server cannot trade are disabled", () => {
    const status = switched({ kalshi: true });
    const html = renderToStaticMarkup(createElement(LiveView, { status, error: null }));
    for (const name of ["Kalshi", "Novig", "ProphetX"]) expect(html).toContain(`aria-label="${name} real money"`);
    const inputs = html.match(/<input[^>]*role="switch"[^>]*>/g) ?? [];
    expect(inputs).toHaveLength(3);
    const [kalshi, novig, prophetx] = inputs;
    expect(kalshi).toContain('checked=""');
    expect(novig).not.toContain("disabled");
    expect(prophetx).toContain('disabled=""');
  });

  it.each([["the guest", "guest"], ["a signed-out viewer", null]] as const)(
    "shows %s every switch, all disabled, with the read-only hint",
    (_name, role) => {
      const status = switched({ kalshi: true });
      const html = renderToStaticMarkup(createElement(ViewerProvider, { role }, createElement(LiveView, { status, error: null })));
      const inputs = html.match(/<input[^>]*role="switch"[^>]*>/g) ?? [];
      expect(inputs).toHaveLength(3);
      for (const input of inputs) expect(input).toContain('disabled=""');
      if (role === "guest") expect(html).toContain("Guest access is read-only.");
    }
  );

  it("enables the switches for the owner", () => {
    const status = switched({ kalshi: true });
    const html = renderToStaticMarkup(createElement(ViewerProvider, { role: "owner" }, createElement(LiveView, { status, error: null })));
    expect(html).not.toContain("Guest access is read-only.");
    const inputs = html.match(/<input[^>]*role="switch"[^>]*>/g) ?? [];
    expect(inputs[0]).not.toContain("disabled");
  });
});

describe("location and balance notices", () => {
  const until = "2026-12-05T18:30:00+00:00";
  function withNovig(extra: Record<string, unknown>) {
    const base = multi();
    return armedStatus({
      multi_venue: { ...base, venues: { ...base.venues, novig: { ...base.venues.novig, ...extra } } }
    });
  }

  it("a location pause shows a banner naming the cause and the fix", () => {
    const status = withNovig({
      pause_kind: "location",
      location_failed_at: "2026-12-05T18:00:00+00:00",
      problem: `paused until ${until}: Novig's location check failed (451): open the Novig app`
    });
    const [alert] = venueAlerts(status, Date.parse("2026-12-05T18:01:00Z"));
    expect(alert).toMatchObject({ venue: "novig", severity: "error" });
    expect(alert.title).toContain("location check failed");
    expect(alert.body).toContain("Open the Novig app");
    expect(alert.body).toContain("tries again automatically");
    const html = renderToStaticMarkup(createElement(LiveView, { status, error: null }));
    expect(html).toContain("Novig is paused: its location check failed");
  });

  it("a recent location failure that has cleared is an info note; an old one is gone", () => {
    const status = withNovig({ pause_kind: null, problem: null, location_failed_at: "2026-12-05T18:00:00Z" });
    expect(venueAlerts(status, Date.parse("2026-12-05T19:00:00Z"))[0].severity).toBe("info");
    expect(venueAlerts(status, Date.parse("2026-12-07T19:00:00Z"))).toEqual([]);
  });

  it("a balance pause says to add funds", () => {
    const status = withNovig({ pause_kind: "balance", problem: `paused until ${until}: Novig refused` });
    const [alert] = venueAlerts(status);
    expect(alert.severity).toBe("warning");
    expect(alert.body).toContain("Add funds");
  });

  it("no notice when nothing is wrong", () => {
    expect(venueAlerts(liveStatus())).toEqual([]);
  });

  it("refused orders say when location or balance was the cause", () => {
    expect(orderStatusLabel(liveOrder({ status: "rejected", error: "Novig refused the order: HTTP 451 GEOLOCATION_OUT_OF_BOUNDARY" }))).toBe(
      "Refused · location"
    );
    expect(orderStatusLabel(liveOrder({ status: "rejected", error: "HTTP 422 INSUFFICIENT_BALANCE" }))).toBe("Refused · balance");
    expect(refusedForLocation("HTTP 4510")).toBe(false);
  });

  it("book switches read well in the control log", () => {
    expect(eventLabel("book_on")).toBe("Book switched on");
    expect(eventLabel("book_off")).toBe("Book switched off");
  });
});

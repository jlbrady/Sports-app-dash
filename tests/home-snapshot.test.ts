import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { DemoTradeDto } from "@/lib/research/types";

import { armedStatus, liveOrder, liveStatus } from "./live-fixtures";

const getLiveStatus = vi.fn();
const getActiveOpportunities = vi.fn();
const getOpenDemoTrades = vi.fn();
const getSystemHealth = vi.fn();
const getPageDashboardPayload = vi.fn();
const getGameStreams = vi.fn();
const getGameScores = vi.fn();

vi.mock("@/lib/live/backend", () => ({ getLiveStatus: () => getLiveStatus() }));
vi.mock("@/lib/research/service", () => ({
  getActiveOpportunities: () => getActiveOpportunities(),
  getOpenDemoTrades: () => getOpenDemoTrades(),
  getSystemHealth: () => getSystemHealth()
}));
vi.mock("@/lib/sports/service", () => ({ getPageDashboardPayload: () => getPageDashboardPayload() }));
vi.mock("@/lib/home/streams", () => ({ getGameStreams: () => getGameStreams() }));
vi.mock("@/lib/home/scores", () => ({ getGameScores: () => getGameScores() }));

const { loadHomeSnapshot } = await import("@/lib/home/snapshot");

const empty = { data: { items: [], total: 0, limit: 0, offset: 0 }, source: "live", error: null };
const paperTrade = {
  demo_trade_id: "t1",
  status: "open",
  venue: "novig",
  selection_label: "Knicks",
  entry_price: 0.4,
  stake: 10,
  entry_expected_return: 0.05,
  closed_at: null,
  event: { display_name: "New York Knicks at Boston Celtics", league: "NBA", scheduled_start: "2026-12-07T00:00:00Z" }
} as unknown as DemoTradeDto;

beforeEach(() => {
  getLiveStatus.mockResolvedValue(liveStatus());
  getActiveOpportunities.mockResolvedValue(empty);
  getOpenDemoTrades.mockResolvedValue({ ...empty, data: { items: [paperTrade], total: 1, limit: 1, offset: 0 } });
  getSystemHealth.mockResolvedValue({ data: null, source: "unavailable", error: "down" });
  getPageDashboardPayload.mockResolvedValue({ generatedAt: "2026-12-06T17:00:00Z", teams: [], sourceHealth: [] });
  getGameStreams.mockResolvedValue([]);
  getGameScores.mockResolvedValue([]);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("home snapshot", () => {
  it("never serves invented data outside local development, even when asked", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const snapshot = await loadHomeSnapshot({ sample: true });
    expect(snapshot.source).toBe("live");
    expect(getLiveStatus).toHaveBeenCalled();
  });

  it("serves the labelled sample only to a development server that asks for it", async () => {
    vi.stubEnv("NODE_ENV", "development");
    expect((await loadHomeSnapshot({ sample: true })).source).toBe("sample");
    expect((await loadHomeSnapshot()).source).toBe("live");
  });

  it("shows open paper trades while real money is off, flagged as paper", async () => {
    const snapshot = await loadHomeSnapshot();
    expect(snapshot.money?.armed).toBe(false);
    expect(snapshot.positions).toEqual([expect.objectContaining({ id: "t1", real: false, cost: 10, expectedPnl: 0.5 })]);
  });

  it("shows only real-money bets while real money is on, without reading paper trades", async () => {
    getLiveStatus.mockResolvedValue(armedStatus({ positions: [liveOrder({ position_status: "open" })] }));
    const snapshot = await loadHomeSnapshot();
    expect(getOpenDemoTrades).not.toHaveBeenCalled();
    expect(snapshot.positions.length).toBe(1);
    expect(snapshot.positions.every((p) => p.real)).toBe(true);
  });

  it("shows Novig's trading subaccount at the top, never its main wallet", async () => {
    const balances = { novig: { wallet: "0.00", subaccount: "11.54", error: null, read_at: "2026-12-06T17:40:00Z" } };
    getLiveStatus.mockResolvedValue(liveStatus({ balances } as never));
    expect((await loadHomeSnapshot()).money?.venues.find((v) => v.id === "novig")?.balance).toBe(11.54);
    getLiveStatus.mockResolvedValue(liveStatus({ balances: { novig: { ...balances.novig, subaccount: null, subaccount_error: "timeout" } } } as never));
    expect((await loadHomeSnapshot()).money?.venues.find((v) => v.id === "novig")?.balance).toBeNull();
  });

  it("says what failed instead of filling in, when the backend is down", async () => {
    getLiveStatus.mockRejectedValue(new Error("access token required"));
    getActiveOpportunities.mockResolvedValue({ data: null, source: "unavailable", error: "timeout" });
    getPageDashboardPayload.mockRejectedValue(new Error("boom"));
    const snapshot = await loadHomeSnapshot();
    expect(snapshot.source).toBe("live");
    expect(snapshot.money).toBeNull();
    expect(snapshot.edges).toEqual([]);
    expect(snapshot.teams).toEqual([]);
    expect(snapshot.problems.join(" | ")).toContain("Real-money status unavailable (access token required)");
    expect(snapshot.problems.join(" | ")).toContain("Edges unavailable (timeout)");
    expect(snapshot.problems.join(" | ")).toContain("Team schedules unavailable");
  });
});

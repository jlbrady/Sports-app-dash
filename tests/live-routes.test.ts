import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/live/control/route";
import { GET } from "@/app/api/live/status/route";
import { resetPasswordAttempts } from "@/lib/live/auth";
import { SESSION_COOKIE, createSessionToken } from "@/lib/security/session";

import { armedStatus, liveStatus } from "./live-fixtures";

const ORIGIN = "https://sillysportsdash.com";
const TOKEN = "c".repeat(64);

/** The owner's browser: same origin and signed in (HTTP Basic here; the session cookie is equivalent). */
const OWNER = { origin: ORIGIN, host: "sillysportsdash.com", authorization: `Basic ${btoa("owner:owner-pw")}` };

function control(body: unknown, headers: Record<string, string> = OWNER) {
  return POST(
    new Request(`${ORIGIN}/api/live/control`, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body)
    })
  );
}

function backendReturns(status: number, body: unknown) {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function sentTo(fetchMock: ReturnType<typeof vi.fn>) {
  const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
  return { url, init, headers: init.headers as Record<string, string>, body: JSON.parse(String(init.body ?? "null")) };
}

beforeEach(() => {
  process.env.SITE_PASSWORD = "owner-pw";
  process.env.LIVE_CONTROL_TOKEN = TOKEN;
  process.env.RESEARCH_API_BASE_URL = "https://api.test";
  resetPasswordAttempts();
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.SITE_PASSWORD;
  delete process.env.LIVE_CONTROL_TOKEN;
  delete process.env.RESEARCH_API_BASE_URL;
  delete process.env.RESEARCH_API_TOKEN;
});

describe("POST /api/live/control: signed out (owner decision 2026-12-11: every page and API needs sign-in)", () => {
  const SIGNED_OUT = { origin: ORIGIN, host: "sillysportsdash.com" };

  it("refuses the switch in either direction without calling the backend", async () => {
    const fetchMock = backendReturns(200, liveStatus());
    for (const body of [{ mode: "paper" }, { mode: "live", password: "owner-pw", confirm: true }, { book: "novig", on: false }]) {
      const response = await control(body, SIGNED_OUT);
      expect(response.status).toBe(401);
      expect((await response.json()).error).toBe("Sign in required");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses a wrong Basic password", async () => {
    const fetchMock = backendReturns(200, liveStatus());
    const response = await control({ mode: "paper" }, { ...SIGNED_OUT, authorization: `Basic ${btoa("owner:nope")}` });
    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("POST /api/live/control: the guest account can only read", () => {
  const ARM = { mode: "live", password: "owner-pw", confirm: true };
  const BOOK_ON = { book: "novig", on: true, password: "owner-pw", confirm: true };

  it.each([
    ["Basic auth", { origin: ORIGIN, host: "sillysportsdash.com", authorization: `Basic ${btoa("guest:guest")}` }],
    ["a session", null]
  ])("refuses a guest by %s: arm, disarm and book switches, without calling the backend", async (_name, given) => {
    const headers =
      given ?? {
        origin: ORIGIN,
        host: "sillysportsdash.com",
        cookie: `${SESSION_COOKIE}=${(await createSessionToken("guest", true))!.token}`
      };
    const fetchMock = backendReturns(200, armedStatus());
    for (const body of [ARM, { mode: "paper" }, BOOK_ON, { book: "novig", on: false }]) {
      const response = await control(body, headers);
      expect(response.status, JSON.stringify(body)).toBe(403);
      expect((await response.json()).error).toBe("Guest access is read-only");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("a guest's attempts never touch the owner's password lockout", async () => {
    const guest = { origin: ORIGIN, host: "sillysportsdash.com", authorization: `Basic ${btoa("guest:guest")}` };
    backendReturns(200, armedStatus());
    for (let i = 0; i < 6; i += 1) await control({ ...ARM, password: "nope" }, guest);
    expect((await control(ARM)).status).toBe(200);
  });

  it("the owner's session flow is unchanged", async () => {
    const owner = { origin: ORIGIN, host: "sillysportsdash.com", cookie: `${SESSION_COOKIE}=${(await createSessionToken("owner", true))!.token}` };
    backendReturns(200, armedStatus());
    expect((await control(ARM, owner)).status).toBe(200);
    expect((await control({ mode: "paper" }, owner)).status).toBe(200);
  });
});

describe("POST /api/live/control: turning real money ON", () => {
  it("arms with the right password and confirmation, via the backend's token", async () => {
    const fetchMock = backendReturns(200, armedStatus());
    const response = await control({ mode: "live", password: "owner-pw", confirm: true, note: "trial" });

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = await response.json();
    expect(body.ok).toBe(true);
    expect(body.status.mode).toBe("live");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const sent = sentTo(fetchMock);
    expect(sent.url).toBe("https://api.test/api/v1/live/control");
    expect(sent.init.method).toBe("POST");
    expect(sent.init.cache).toBe("no-store");
    expect(sent.headers["x-live-control-token"]).toBe(TOKEN);
    expect(sent.body).toEqual({ armed: true, actor: "website", note: "trial" });
  });

  it("never forwards the password to the backend", async () => {
    const fetchMock = backendReturns(200, armedStatus());
    await control({ mode: "live", password: "owner-pw", confirm: true });
    expect(String(sentTo(fetchMock).init.body)).not.toContain("owner-pw");
  });

  it("sends the research API token too when configured", async () => {
    process.env.RESEARCH_API_TOKEN = "research-tok";
    const fetchMock = backendReturns(200, armedStatus());
    await control({ mode: "live", password: "owner-pw", confirm: true });
    expect(sentTo(fetchMock).headers["x-research-token"]).toBe("research-tok");
  });

  it("refuses a wrong password without calling the backend", async () => {
    const fetchMock = backendReturns(200, armedStatus());
    const response = await control({ mode: "live", password: "nope", confirm: true });
    expect(response.status).toBe(401);
    expect((await response.json()).error).toMatch(/wrong password/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses without the confirmation", async () => {
    const fetchMock = backendReturns(200, armedStatus());
    for (const confirm of [undefined, false, "true", 1]) {
      const response = await control({ mode: "live", password: "owner-pw", confirm });
      expect(response.status).toBe(400);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses when the site has no password configured", async () => {
    delete process.env.SITE_PASSWORD;
    const fetchMock = backendReturns(200, armedStatus());
    const response = await control({ mode: "live", password: "", confirm: true });
    expect(response.status).toBe(409);
    expect((await response.json()).error).toContain("SITE_PASSWORD");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("locks out after repeated wrong passwords", async () => {
    vi.useFakeTimers();
    try {
      backendReturns(200, armedStatus());
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const pending = control({ mode: "live", password: `guess-${attempt}`, confirm: true });
        await vi.runAllTimersAsync();
        expect((await pending).status).toBe(401);
      }
      const locked = await control({ mode: "live", password: "owner-pw", confirm: true });
      expect(locked.status).toBe(429);
    } finally {
      vi.useRealTimers();
    }
  });

  it("passes the backend's 'executor not ready' refusal through", async () => {
    backendReturns(409, { detail: "cannot turn on real money: LIVE_EXECUTION_ENABLED=1 is not set on the server" });
    const response = await control({ mode: "live", password: "owner-pw", confirm: true });
    expect(response.status).toBe(409);
    expect((await response.json()).error).toContain("LIVE_EXECUTION_ENABLED");
  });

  it("reports a missing website token without calling the backend", async () => {
    delete process.env.LIVE_CONTROL_TOKEN;
    const fetchMock = backendReturns(200, armedStatus());
    const response = await control({ mode: "live", password: "owner-pw", confirm: true });
    expect(response.status).toBe(503);
    expect((await response.json()).error).toContain("LIVE_CONTROL_TOKEN");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("maps a backend outage to 502", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("fetch failed");
      })
    );
    const response = await control({ mode: "live", password: "owner-pw", confirm: true });
    expect(response.status).toBe(502);
    expect((await response.json()).ok).toBe(false);
  });
});

describe("POST /api/live/control: turning real money OFF", () => {
  it("needs no password", async () => {
    const fetchMock = backendReturns(200, liveStatus());
    const response = await control({ mode: "paper" });
    expect(response.status).toBe(200);
    expect(sentTo(fetchMock).body).toMatchObject({ armed: false, actor: "website" });
  });

  it("ignores a stray password and never arms", async () => {
    const fetchMock = backendReturns(200, liveStatus());
    await control({ mode: "paper", password: "owner-pw", confirm: true });
    expect(sentTo(fetchMock).body.armed).toBe(false);
  });

  it("works even when SITE_PASSWORD is missing", async () => {
    delete process.env.SITE_PASSWORD;
    backendReturns(200, liveStatus());
    expect((await control({ mode: "paper" })).status).toBe(200);
  });
});

describe("POST /api/live/control: request hygiene", () => {
  it.each([
    [{ host: "sillysportsdash.com" }],
    [{ origin: "https://evil.example", host: "sillysportsdash.com" }]
  ])("refuses cross-site or origin-less requests %j", async (headers) => {
    const fetchMock = backendReturns(200, liveStatus());
    const response = await control({ mode: "paper" }, headers);
    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(["not json", "[]", "null", JSON.stringify({ mode: "LIVE" }), JSON.stringify({ mode: true }), JSON.stringify({})])(
    "refuses malformed body %s",
    async (body) => {
      const fetchMock = backendReturns(200, liveStatus());
      const response = await control(body);
      expect(response.status).toBe(400);
      expect(fetchMock).not.toHaveBeenCalled();
    }
  );

  it("truncates long notes", async () => {
    const fetchMock = backendReturns(200, liveStatus());
    await control({ mode: "paper", note: "x".repeat(500) });
    expect(sentTo(fetchMock).body.note).toHaveLength(200);
  });
});

describe("GET /api/live/status", () => {
  it("returns the backend status uncached, without the control token", async () => {
    const fetchMock = backendReturns(200, liveStatus());
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect((await response.json()).status.mode).toBe("paper");
    const sent = sentTo(fetchMock);
    expect(sent.url).toBe("https://api.test/api/v1/live/status");
    expect(sent.headers["x-live-control-token"]).toBeUndefined();
    expect(sent.init.cache).toBe("no-store");
  });

  it("reports an unreachable backend as an error, never as paper mode", async () => {
    backendReturns(503, { detail: "starting" });
    const response = await GET();
    expect(response.status).toBe(502);
    const body = await response.json();
    expect(body.ok).toBe(false);
    expect(body.status).toBeUndefined();
  });

  it("passes the research gate's 401 through", async () => {
    backendReturns(401, { detail: "access token required" });
    expect((await GET()).status).toBe(401);
  });
});

describe("POST /api/live/control: book switches", () => {
  it("switching a book ON needs the password and a confirm", async () => {
    const fetchMock = backendReturns(200, liveStatus());
    expect((await control({ book: "novig", on: true })).status).toBe(400);
    expect((await control({ book: "novig", on: true, confirm: true })).status).toBe(401);
    expect((await control({ book: "novig", on: true, confirm: true, password: "nope" })).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
    const response = await control({ book: "novig", on: true, confirm: true, password: "owner-pw" });
    expect(response.status).toBe(200);
    const sent = sentTo(fetchMock);
    expect(sent.url).toBe("https://api.test/api/v1/live/control");
    expect(sent.headers["x-live-control-token"]).toBe(TOKEN);
    expect(sent.body).toMatchObject({ book: "novig", on: true, actor: "website" });
    expect(sent.body).not.toHaveProperty("password");
    expect(sent.body).not.toHaveProperty("armed");
  });

  it("switching a book ON is refused without SITE_PASSWORD", async () => {
    delete process.env.SITE_PASSWORD;
    const fetchMock = backendReturns(200, liveStatus());
    expect((await control({ book: "novig", on: true, confirm: true, password: "x" })).status).toBe(409);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("wrong passwords on book switches count toward the same lockout", async () => {
    backendReturns(200, liveStatus());
    for (let i = 0; i < 10; i += 1) await control({ book: "kalshi", on: true, confirm: true, password: "x" });
    expect((await control({ mode: "live", confirm: true, password: "owner-pw" })).status).toBe(429);
  }, 20_000);

  it("switching a book OFF needs no password, even without SITE_PASSWORD", async () => {
    delete process.env.SITE_PASSWORD;
    const fetchMock = backendReturns(200, liveStatus());
    expect((await control({ book: "kalshi", on: false })).status).toBe(200);
    expect(sentTo(fetchMock).body).toMatchObject({ book: "kalshi", on: false });
  });

  it.each([
    [{ book: "draftkings", on: true, confirm: true, password: "owner-pw" }],
    [{ book: "novig", on: "true", confirm: true, password: "owner-pw" }],
    [{ book: "novig", on: 1, confirm: true, password: "owner-pw" }],
    [{ book: "novig" }],
    [{ book: "novig", on: true, mode: "live", confirm: true, password: "owner-pw" }]
  ])("refuses a malformed book switch %j", async (body) => {
    const fetchMock = backendReturns(200, liveStatus());
    expect((await control(body)).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

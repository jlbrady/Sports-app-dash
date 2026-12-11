/**
 * The sign-in wall (owner decision 2026-12-11: every page and API needs sign-in; the owner
 * account can change things, the guest account (guest / guest) can only read), as a matrix
 * against proxy.ts: signed out, guest by session, guest by Basic auth, owner by session, owner
 * by Basic auth, and the gate off.
 */
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { GUEST_PASSWORD, GUEST_USERNAME } from "@/lib/security/accounts";
import { SESSION_COOKIE, createSessionToken } from "@/lib/security/session";
import { proxy } from "@/proxy";

const BASE = "https://example.test";
const basic = (user: string, pass: string) => `Basic ${btoa(`${user}:${pass}`)}`;

type Headers = Record<string, string>;

function call(path: string, method = "GET", headers: Headers = {}) {
  return proxy(new NextRequest(`${BASE}${path}`, { method, headers }));
}

async function sessionHeaders(role: "owner" | "guest"): Promise<Headers> {
  const issued = await createSessionToken(role, false);
  return { cookie: `${SESSION_COOKIE}=${issued!.token}` };
}

const PAGES = ["/", "/research", "/research/explorer", "/live", "/system"];
const READ_APIS = ["/api/dashboard", "/api/live/status", "/api/system/status", "/api/research/opportunities/abc/observations"];
const CHANGE_METHODS = ["POST", "PUT", "PATCH", "DELETE"];
const OPEN = ["/login", "/robots.txt"];

beforeEach(() => {
  process.env.SITE_PASSWORD = "owner-pw";
});

afterEach(() => {
  delete process.env.SITE_PASSWORD;
  delete process.env.SITE_USERNAME;
});

describe("the guest account", () => {
  it("is guest / guest, shared on purpose", () => {
    expect(GUEST_USERNAME).toBe("guest");
    expect(GUEST_PASSWORD).toBe("guest");
  });
});

describe("signed out", () => {
  it("can reach only the login page, the auth routes and robots.txt", async () => {
    for (const path of OPEN) expect((await call(path)).status, path).toBe(200);
    expect((await call("/api/auth/login", "POST")).status).toBe(200);
    expect((await call("/api/auth/logout", "POST")).status).toBe(200);
  });

  it("is sent to /login from every page, for every method", async () => {
    for (const path of PAGES) {
      for (const method of ["GET", "HEAD", ...CHANGE_METHODS]) {
        const response = await call(path, method);
        expect(response.status, `${method} ${path}`).toBe(303);
        expect(new URL(response.headers.get("location")!).pathname).toBe("/login");
      }
    }
    const response = await call("/research/explorer?league=nba");
    expect(response.headers.get("location")).toBe(`${BASE}/login?next=%2Fresearch%2Fexplorer%3Fleague%3Dnba`);
  });

  it("gets 401 JSON from every API, for every method, without a Basic-auth prompt", async () => {
    for (const path of [...READ_APIS, "/api/dashboard?force=1", "/api/live/control"]) {
      for (const method of ["GET", "HEAD", ...CHANGE_METHODS]) {
        const response = await call(path, method);
        expect(response.status, `${method} ${path}`).toBe(401);
        expect(response.headers.get("www-authenticate")).toBeNull();
        expect(response.headers.get("cache-control")).toBe("no-store");
      }
    }
    expect((await (await call("/api/dashboard")).json()).error).toBe("Sign in required");
  });

  it("gets nothing with wrong credentials", async () => {
    for (const authorization of [basic("owner", "nope"), basic("guest", "nope"), basic("nobody", "guest"), "Bearer x"]) {
      expect((await call("/api/dashboard", "GET", { authorization })).status).toBe(401);
    }
    expect((await call("/", "GET", { cookie: `${SESSION_COOKIE}=v2.1.s.o.forged` })).status).toBe(303);
  });
});

describe.each([
  ["guest by session", () => sessionHeaders("guest")],
  ["guest by Basic auth", async () => ({ authorization: basic("guest", "guest") })]
])("%s", (_name, headersFor) => {
  it("may read every page and read API", async () => {
    const headers = await headersFor();
    for (const path of [...PAGES, ...READ_APIS]) {
      for (const method of ["GET", "HEAD"]) {
        expect((await call(path, method, headers)).status, `${method} ${path}`).toBe(200);
      }
    }
  });

  it("gets 403 'Guest access is read-only' for any change, and for a forced rebuild", async () => {
    const headers = await headersFor();
    const forced = await call("/api/dashboard?force=1", "GET", headers);
    expect(forced.status).toBe(403);
    expect((await forced.json()).error).toBe("Guest access is read-only");
    for (const path of ["/api/live/control", "/api/dashboard", "/live", "/"]) {
      for (const method of CHANGE_METHODS) {
        const response = await call(path, method, headers);
        expect(response.status, `${method} ${path}`).toBe(403);
        expect(response.headers.get("cache-control")).toBe("no-store");
      }
    }
  });

  it("may still sign out", async () => {
    expect((await call("/api/auth/logout", "POST", await headersFor())).status).toBe(200);
  });
});

describe.each([
  ["owner by session", () => sessionHeaders("owner")],
  ["owner by Basic auth", async () => ({ authorization: basic("owner", "owner-pw") })]
])("%s", (_name, headersFor) => {
  it("may read and change everything", async () => {
    const headers = await headersFor();
    for (const path of [...PAGES, ...READ_APIS]) expect((await call(path, "GET", headers)).status, path).toBe(200);
    expect((await call("/api/dashboard?force=1", "GET", headers)).status).toBe(200);
    for (const method of CHANGE_METHODS) {
      expect((await call("/api/live/control", method, headers)).status, method).toBe(200);
    }
  });
});

describe("a SITE_USERNAME of 'guest'", () => {
  it("turns the guest account off instead of colliding with the owner", async () => {
    process.env.SITE_USERNAME = "guest";
    expect((await call("/api/dashboard", "GET", { authorization: basic("guest", "guest") })).status).toBe(401);
    expect((await call("/api/live/control", "POST", { authorization: basic("guest", "owner-pw") })).status).toBe(200);
    // No guest session can be issued, and none is honoured.
    expect(await createSessionToken("guest", true)).toBeNull();
    const owner = await sessionHeaders("owner");
    expect((await call("/api/live/control", "POST", owner)).status).toBe(200);
  });
});

describe("gate off (no SITE_PASSWORD: local development)", () => {
  it("leaves everything open, as before", async () => {
    delete process.env.SITE_PASSWORD;
    for (const path of [...PAGES, ...READ_APIS, "/api/dashboard?force=1"]) expect((await call(path)).status, path).toBe(200);
    expect((await call("/api/live/control", "POST")).status).toBe(200);
  });
});

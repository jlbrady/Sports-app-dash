import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { POST as login } from "@/app/api/auth/login/route";
import { POST as logout } from "@/app/api/auth/logout/route";
import { resetPasswordAttempts } from "@/lib/live/auth";
import {
  SESSION_COOKIE,
  STANDARD_SESSION_MS,
  TRUSTED_SESSION_MS,
  createSessionToken,
  safeNextPath,
  verifySessionToken
} from "@/lib/security/session";
import { proxy } from "@/proxy";

const DAY = 24 * 60 * 60 * 1000;

function loginRequest(body: unknown, origin = "https://example.test") {
  return new Request("https://example.test/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json", origin, host: "example.test" },
    body: JSON.stringify(body)
  });
}

function cookieFrom(response: Response) {
  const header = response.headers.get("set-cookie") ?? "";
  return header.match(new RegExp(`${SESSION_COOKIE}=([^;]*)`))?.[1] ?? null;
}

describe("login sessions", () => {
  beforeEach(() => {
    process.env.SITE_PASSWORD = "pw";
    resetPasswordAttempts();
  });
  afterEach(() => {
    delete process.env.SITE_PASSWORD;
    delete process.env.SITE_USERNAME;
    delete process.env.SESSION_SECRET;
    resetPasswordAttempts();
  });

  it("issues 90-day trusted and 7-day standard sessions", async () => {
    const now = Date.UTC(2026, 11, 2);
    const trusted = await createSessionToken(true, now);
    const standard = await createSessionToken(false, now);
    expect(trusted?.session.expiresAt).toBe(now + TRUSTED_SESSION_MS);
    expect(standard?.session.expiresAt).toBe(now + STANDARD_SESSION_MS);
    expect(await verifySessionToken(trusted?.token, now + 89 * DAY)).toEqual({ expiresAt: now + TRUSTED_SESSION_MS, trusted: true });
    expect(await verifySessionToken(trusted?.token, now + 91 * DAY)).toBeNull();
    expect(await verifySessionToken(standard?.token, now + 8 * DAY)).toBeNull();
  });

  it("rejects tampered tokens and signs every device out when the password or secret changes", async () => {
    const issued = await createSessionToken(false);
    const [v, , kind, sig] = issued!.token.split(".");
    expect(await verifySessionToken(`${v}.${Date.now() + 80 * DAY}.${kind}.${sig}`)).toBeNull();
    expect(await verifySessionToken(issued!.token.replace(".s.", ".t."))).toBeNull();
    expect(await verifySessionToken(issued!.token)).not.toBeNull();
    process.env.SESSION_SECRET = "rotated";
    expect(await verifySessionToken(issued!.token)).toBeNull();
    delete process.env.SESSION_SECRET;
    process.env.SITE_PASSWORD = "new";
    expect(await verifySessionToken(issued!.token)).toBeNull();
    delete process.env.SITE_PASSWORD;
    expect(await createSessionToken(true)).toBeNull();
  });

  it("signs in with the right credentials, and the cookie opens the gate", async () => {
    const response = await login(loginRequest({ username: "owner", password: "pw", trust: true, next: "/research" }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, next: "/research" });
    const token = cookieFrom(response);
    expect(token).toBeTruthy();
    const setCookie = response.headers.get("set-cookie")!.toLowerCase();
    expect(setCookie).toContain("httponly");
    expect(setCookie).toContain("samesite=lax");

    const page = await proxy(new NextRequest("https://example.test/live", { headers: { cookie: `${SESSION_COOKIE}=${token}` } }));
    expect(page.status).toBe(200);
  });

  it("renews a trusted session that is in use", async () => {
    const old = await createSessionToken(true, Date.now() - 10 * DAY);
    const response = await proxy(new NextRequest("https://example.test/", { headers: { cookie: `${SESSION_COOKIE}=${old!.token}` } }));
    expect(response.status).toBe(200);
    const renewed = cookieFrom(response);
    expect(renewed).toBeTruthy();
    expect((await verifySessionToken(renewed))!.expiresAt).toBeGreaterThan(old!.session.expiresAt);
  });

  it("refuses wrong credentials, cross-site posts, and locks after repeated failures", async () => {
    expect((await login(loginRequest({ username: "owner", password: "nope" }))).status).toBe(401);
    expect((await login(loginRequest({ username: "someone", password: "pw" }))).status).toBe(401);
    expect((await login(loginRequest({ username: "owner", password: "pw" }, "https://evil.test"))).status).toBe(403);
    for (let i = 0; i < 3; i += 1) await login(loginRequest({ username: "owner", password: "nope" }));
    expect((await login(loginRequest({ username: "owner", password: "pw" }))).status).toBe(429);
  }, 15_000);

  it("never redirects off-site after sign-in", () => {
    expect(safeNextPath("/research?book=all")).toBe("/research?book=all");
    expect(safeNextPath("//evil.test")).toBe("/");
    expect(safeNextPath("https://evil.test")).toBe("/");
    expect(safeNextPath("/\\evil.test")).toBe("/");
    expect(safeNextPath("/login")).toBe("/");
    expect(safeNextPath(undefined)).toBe("/");
  });

  it("signs out by clearing the cookie", async () => {
    const response = await logout(
      new Request("https://example.test/api/auth/logout", { method: "POST", headers: { origin: "https://example.test", host: "example.test" } })
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toMatch(new RegExp(`${SESSION_COOKIE}=;`));
  });
});

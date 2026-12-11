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

/**
 * A v1 token exactly as the code before 2026-12-11 signed it, so the owner's existing session
 * is proven to survive the deploy (key: SHA-256 of the same material; HMAC-SHA256 of the payload).
 */
async function legacyV1Token(expiresAt: number, trusted: boolean) {
  const payload = `v1.${expiresAt}.${trusted ? "t" : "s"}`;
  const material = new TextEncoder().encode(
    `ssd-session-v1\u0000${process.env.SESSION_SECRET ?? ""}\u0000${process.env.SITE_USERNAME || "owner"}\u0000${process.env.SITE_PASSWORD}`
  );
  const key = await crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", material), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const bytes = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload)));
  const signature = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${payload}.${signature}`;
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
    const trusted = await createSessionToken("owner", true, now);
    const standard = await createSessionToken("owner", false, now);
    expect(trusted?.session.expiresAt).toBe(now + TRUSTED_SESSION_MS);
    expect(standard?.session.expiresAt).toBe(now + STANDARD_SESSION_MS);
    expect(await verifySessionToken(trusted?.token, now + 89 * DAY)).toEqual({ expiresAt: now + TRUSTED_SESSION_MS, trusted: true, role: "owner" });
    expect(await verifySessionToken(trusted?.token, now + 91 * DAY)).toBeNull();
    expect(await verifySessionToken(standard?.token, now + 8 * DAY)).toBeNull();
  });

  it("rejects tampered tokens and signs every device out when the password or secret changes", async () => {
    const issued = await createSessionToken("owner", false);
    const [v, , kind, role, sig] = issued!.token.split(".");
    expect(await verifySessionToken(`${v}.${Date.now() + 80 * DAY}.${kind}.${role}.${sig}`)).toBeNull();
    expect(await verifySessionToken(issued!.token.replace(".s.", ".t."))).toBeNull();
    expect(await verifySessionToken(issued!.token)).not.toBeNull();
    process.env.SESSION_SECRET = "rotated";
    expect(await verifySessionToken(issued!.token)).toBeNull();
    delete process.env.SESSION_SECRET;
    process.env.SITE_PASSWORD = "new";
    expect(await verifySessionToken(issued!.token)).toBeNull();
    delete process.env.SITE_PASSWORD;
    expect(await createSessionToken("owner", true)).toBeNull();
  });

  it("puts the role in the signed v2 token: owner and guest", async () => {
    const now = Date.UTC(2026, 11, 11);
    const owner = await createSessionToken("owner", true, now);
    const guest = await createSessionToken("guest", false, now);
    expect(owner!.token).toMatch(/^v2\.\d+\.t\.o\.[\w-]+$/);
    expect(guest!.token).toMatch(/^v2\.\d+\.s\.g\.[\w-]+$/);
    expect(await verifySessionToken(owner!.token, now + DAY)).toEqual({ expiresAt: now + TRUSTED_SESSION_MS, trusted: true, role: "owner" });
    expect(await verifySessionToken(guest!.token, now + DAY)).toEqual({ expiresAt: now + STANDARD_SESSION_MS, trusted: false, role: "guest" });
    // Expiry is still enforced for both roles.
    expect(await verifySessionToken(guest!.token, now + 8 * DAY)).toBeNull();
    expect(await verifySessionToken(owner!.token, now + 91 * DAY)).toBeNull();
  });

  it("rejects a guest token whose role was changed to owner", async () => {
    const guest = await createSessionToken("guest", true);
    const promoted = guest!.token.replace(/^(v2\.\d+\.[ts])\.g\./, "$1.o.");
    expect(promoted).not.toBe(guest!.token);
    expect(await verifySessionToken(promoted)).toBeNull();
    expect(await verifySessionToken(guest!.token.replace(".g.", ".x."))).toBeNull();
    const page = await proxy(new NextRequest("https://example.test/live", { method: "POST", headers: { cookie: `${SESSION_COOKIE}=${promoted}` } }));
    expect(page.status).toBe(303);
  });

  it("accepts a session issued before the change (v1) as the owner", async () => {
    const now = Date.now();
    const legacy = await legacyV1Token(now + 30 * DAY, true);
    expect(await verifySessionToken(legacy, now)).toEqual({ expiresAt: now + 30 * DAY, trusted: true, role: "owner" });
    const control = await proxy(
      new NextRequest("https://example.test/api/live/control", { method: "POST", headers: { cookie: `${SESSION_COOKIE}=${legacy}` } })
    );
    expect(control.status).toBe(200);
    // Still bound to its kind's lifetime and to the key.
    expect(await verifySessionToken(await legacyV1Token(now + 30 * DAY, false), now)).toBeNull();
    process.env.SITE_PASSWORD = "new";
    expect(await verifySessionToken(legacy, now)).toBeNull();
  });

  it("renews a trusted session with the role it had (a v1 renews as a v2 owner)", async () => {
    const guest = await createSessionToken("guest", true, Date.now() - 10 * DAY);
    const renewedGuest = cookieFrom(await proxy(new NextRequest("https://example.test/", { headers: { cookie: `${SESSION_COOKIE}=${guest!.token}` } })));
    expect((await verifySessionToken(renewedGuest))!.role).toBe("guest");

    const legacy = await legacyV1Token(Date.now() + 80 * DAY, true);
    const renewedOwner = cookieFrom(await proxy(new NextRequest("https://example.test/", { headers: { cookie: `${SESSION_COOKIE}=${legacy}` } })));
    expect(renewedOwner).toMatch(/^v2\./);
    expect((await verifySessionToken(renewedOwner))!.role).toBe("owner");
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
    const old = await createSessionToken("owner", true, Date.now() - 10 * DAY);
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

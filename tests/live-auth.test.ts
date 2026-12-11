import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  FAILURE_WINDOW_MS,
  MAX_FAILED_ATTEMPTS,
  isSameOrigin,
  resetPasswordAttempts,
  verifySitePassword
} from "@/lib/live/auth";
import { POST as login } from "@/app/api/auth/login/route";
import { constantTimeEqual } from "@/lib/security/constant-time";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/security/session";

describe("site password check for real money", () => {
  beforeEach(() => resetPasswordAttempts());
  afterEach(() => {
    delete process.env.SITE_PASSWORD;
    resetPasswordAttempts();
  });

  it("refuses to arm at all without a configured SITE_PASSWORD", () => {
    expect(verifySitePassword("anything")).toBe("not_configured");
    expect(verifySitePassword("")).toBe("not_configured");
  });

  it("accepts only the exact password", () => {
    process.env.SITE_PASSWORD = "correct horse";
    expect(verifySitePassword("correct horse")).toBe("ok");
    expect(verifySitePassword("correct horse ")).toBe("wrong");
    expect(verifySitePassword("Correct horse")).toBe("wrong");
    expect(verifySitePassword("")).toBe("wrong");
  });

  it.each([undefined, null, 42, ["correct"], { password: "correct" }, true])(
    "treats a non-string %j as wrong",
    (candidate) => {
      process.env.SITE_PASSWORD = "correct";
      expect(verifySitePassword(candidate)).toBe("wrong");
    }
  );

  it("locks after repeated wrong guesses, even against the right password", () => {
    process.env.SITE_PASSWORD = "pw";
    const start = 1_000_000;
    for (let attempt = 0; attempt < MAX_FAILED_ATTEMPTS; attempt += 1) {
      expect(verifySitePassword("guess", start + attempt)).toBe("wrong");
    }
    expect(verifySitePassword("pw", start + 10)).toBe("locked");
    expect(verifySitePassword("pw", start + FAILURE_WINDOW_MS + MAX_FAILED_ATTEMPTS)).toBe("ok");
  });

  it("a success clears earlier failures", () => {
    process.env.SITE_PASSWORD = "pw";
    for (let attempt = 0; attempt < MAX_FAILED_ATTEMPTS - 1; attempt += 1) verifySitePassword("x", attempt);
    expect(verifySitePassword("pw", 10)).toBe("ok");
    for (let attempt = 0; attempt < MAX_FAILED_ATTEMPTS - 1; attempt += 1) {
      expect(verifySitePassword("x", 20 + attempt)).toBe("wrong");
    }
    expect(verifySitePassword("pw", 30)).toBe("ok");
  });
});

describe("same-origin check", () => {
  const request = (headers: Record<string, string>, url = "https://sillysportsdash.com/api/live/control") =>
    new Request(url, { method: "POST", headers });

  it("accepts the site's own pages", () => {
    expect(isSameOrigin(request({ origin: "https://sillysportsdash.com", host: "sillysportsdash.com" }))).toBe(true);
    expect(
      isSameOrigin(
        request({
          origin: "https://www.sillysportsdash.com",
          host: "internal.vercel",
          "x-forwarded-host": "www.sillysportsdash.com"
        })
      )
    ).toBe(true);
  });

  it.each([
    [{ host: "sillysportsdash.com" }],
    [{ origin: "https://evil.example", host: "sillysportsdash.com" }],
    [{ origin: "https://sillysportsdash.com.evil.example", host: "sillysportsdash.com" }],
    [{ origin: "null", host: "sillysportsdash.com" }],
    [{ origin: "not a url", host: "sillysportsdash.com" }]
  ])("refuses %j", (headers) => {
    expect(isSameOrigin(request(headers))).toBe(false);
  });
});

describe("constant-time comparison", () => {
  it("compares in full", () => {
    expect(constantTimeEqual("abc", "abc")).toBe(true);
    expect(constantTimeEqual("abc", "abd")).toBe(false);
    expect(constantTimeEqual("abc", "abcd")).toBe(false);
    expect(constantTimeEqual("", "")).toBe(true);
    expect(constantTimeEqual("é", "e")).toBe(false);
  });
});

/**
 * Sign-in and the lockout (owner decision 2026-12-11: owner + guest accounts). The lockout
 * counter is shared by everyone, and the guest password is public, so wrong guest attempts
 * never count toward it and a guest sign-in never resets it.
 */
describe("sign-in: owner and guest", () => {
  const ORIGIN = "https://example.test";
  const signIn = (username: string, password: string, trust = false) =>
    login(
      new Request(`${ORIGIN}/api/auth/login`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: ORIGIN, host: "example.test" },
        body: JSON.stringify({ username, password, trust, next: "/research" })
      })
    );
  const roleOf = async (response: Response) => {
    const token = (response.headers.get("set-cookie") ?? "").match(new RegExp(`${SESSION_COOKIE}=([^;]*)`))?.[1];
    return (await verifySessionToken(token))?.role ?? null;
  };

  beforeEach(() => {
    process.env.SITE_PASSWORD = "owner-pw";
    resetPasswordAttempts();
  });
  afterEach(() => {
    delete process.env.SITE_PASSWORD;
    delete process.env.SITE_USERNAME;
    resetPasswordAttempts();
  });

  it("gives each account its own role", async () => {
    const owner = await signIn("owner", "owner-pw", true);
    expect(owner.status).toBe(200);
    expect(await roleOf(owner)).toBe("owner");
    const guest = await signIn("guest", "guest");
    expect(guest.status).toBe(200);
    expect(await guest.json()).toEqual({ ok: true, next: "/research" });
    expect(await roleOf(guest)).toBe("guest");
    // Usernames are trimmed; the guest's is not case-sensitive.
    expect(await roleOf(await signIn(" Guest ", "guest"))).toBe("guest");
  });

  it("refuses the guest password for the owner and the owner password for the guest", async () => {
    expect((await signIn("owner", "guest")).status).toBe(401);
    expect((await signIn("guest", "owner-pw")).status).toBe(401);
  }, 10_000);

  it("never lets wrong guest attempts lock the owner out", async () => {
    await Promise.all(Array.from({ length: MAX_FAILED_ATTEMPTS * 2 }, () => signIn("guest", "wrong")));
    const owner = await signIn("owner", "owner-pw");
    expect(owner.status).toBe(200);
    expect(await roleOf(owner)).toBe("owner");
    // ...nor the real-money password re-entry, which shares the owner's counter.
    expect(verifySitePassword("owner-pw")).toBe("ok");
  }, 10_000);

  it("still locks after 5 wrong owner attempts, and a guest sign-in does not reset that", async () => {
    await Promise.all(Array.from({ length: MAX_FAILED_ATTEMPTS - 1 }, () => signIn("owner", "wrong")));
    expect((await signIn("guest", "guest")).status).toBe(200); // must not clear the 4 failures
    expect((await signIn("owner", "wrong")).status).toBe(401); // the 5th
    expect((await signIn("owner", "owner-pw")).status).toBe(429);
    // The guest can still sign in while the owner is locked out.
    expect((await signIn("guest", "guest")).status).toBe(200);
  }, 10_000);

  it("turns the guest off when SITE_USERNAME is 'guest'", async () => {
    process.env.SITE_USERNAME = "guest";
    expect((await signIn("guest", "guest")).status).toBe(401);
    const owner = await signIn("guest", "owner-pw");
    expect(await roleOf(owner)).toBe("owner");
  }, 10_000);
});

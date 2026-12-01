import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  FAILURE_WINDOW_MS,
  MAX_FAILED_ATTEMPTS,
  isSameOrigin,
  resetPasswordAttempts,
  verifySitePassword
} from "@/lib/live/auth";
import { constantTimeEqual } from "@/lib/security/constant-time";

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

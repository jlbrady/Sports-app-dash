import { afterEach, describe, expect, it } from "vitest";

import { researchAuthHeaders } from "@/lib/research/client";
import { isAuthorized, proxy } from "@/proxy";

const basic = (user: string, pass: string) => `Basic ${btoa(`${user}:${pass}`)}`;

describe("owner gate", () => {
  afterEach(() => {
    delete process.env.SITE_PASSWORD;
    delete process.env.SITE_USERNAME;
    delete process.env.RESEARCH_API_TOKEN;
  });

  it("checks both username and password", () => {
    expect(isAuthorized(basic("owner", "pw"), "owner", "pw")).toBe(true);
    expect(isAuthorized(basic("owner", "nope"), "owner", "pw")).toBe(false);
    expect(isAuthorized(basic("someone", "pw"), "owner", "pw")).toBe(false);
    expect(isAuthorized("Bearer x", "owner", "pw")).toBe(false);
    expect(isAuthorized(null, "owner", "pw")).toBe(false);
    expect(isAuthorized("Basic !!!", "owner", "pw")).toBe(false);
  });

  it("is off without SITE_PASSWORD; with it, anyone may read and only the owner may change", async () => {
    const { NextRequest } = await import("next/server");
    const open = await proxy(new NextRequest("https://example.test/research"));
    expect(open.status).toBe(200);
    expect((await proxy(new NextRequest("https://example.test/api/live/control", { method: "POST" }))).status).toBe(200);

    process.env.SITE_PASSWORD = "pw";
    // Reading: pages and read APIs, no sign-in (owner decision 2026-12-06).
    expect((await proxy(new NextRequest("https://example.test/research?book=all"))).status).toBe(200);
    expect((await proxy(new NextRequest("https://example.test/api/dashboard"))).status).toBe(200);
    expect((await proxy(new NextRequest("https://example.test/api/live/status", { method: "HEAD" }))).status).toBe(200);

    // Changing: every other method, and a forced rebuild of every upstream.
    const post = await proxy(new NextRequest("https://example.test/api/live/control", { method: "POST" }));
    expect(post.status).toBe(401);
    expect(post.headers.get("www-authenticate")).toBeNull();
    expect((await post.json()).error).toBe("Sign in to change anything");
    for (const method of ["PUT", "PATCH", "DELETE"]) {
      expect((await proxy(new NextRequest("https://example.test/api/live/control", { method }))).status).toBe(401);
    }
    expect((await proxy(new NextRequest("https://example.test/api/dashboard?force=1"))).status).toBe(401);
    const pagePost = await proxy(new NextRequest("https://example.test/live", { method: "POST" }));
    expect(pagePost.status).toBe(303);
    expect(pagePost.headers.get("location")).toBe("https://example.test/login?next=%2Flive");

    // The owner may change things, by Basic auth (scripts) or a session cookie (session tests).
    const owner = { authorization: basic("owner", "pw") };
    expect((await proxy(new NextRequest("https://example.test/api/live/control", { method: "POST", headers: owner }))).status).toBe(200);
    expect((await proxy(new NextRequest("https://example.test/api/dashboard?force=1", { headers: owner }))).status).toBe(200);
    expect(
      (await proxy(new NextRequest("https://example.test/api/live/control", { method: "POST", headers: { authorization: basic("owner", "nope") } }))).status
    ).toBe(401);
    expect((await proxy(new NextRequest("https://example.test/login"))).status).toBe(200);
    expect((await proxy(new NextRequest("https://example.test/api/auth/login", { method: "POST" }))).status).toBe(200);
  });

  it("leaves Vercel's own /_vercel/ routes (Web Analytics) and static assets outside the gate", async () => {
    const { config } = await import("@/proxy");
    const gated = (path: string) => new RegExp(`^${config.matcher[0]}$`).test(path);
    expect(gated("/_vercel/insights/script.js")).toBe(false);
    expect(gated("/_vercel/insights/view")).toBe(false);
    expect(gated("/_next/static/chunk.js")).toBe(false);
    for (const path of ["/", "/research", "/api/dashboard", "/api/live/control", "/_vercelx", "/login"]) {
      expect(gated(path), path).toBe(true);
    }
  });

  it("sends the research API token only when configured", () => {
    expect(researchAuthHeaders()).toEqual({});
    process.env.RESEARCH_API_TOKEN = "tok";
    expect(researchAuthHeaders()).toEqual({ "x-research-token": "tok" });
  });
});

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

  it("is off without SITE_PASSWORD and enforced with it", async () => {
    const { NextRequest } = await import("next/server");
    const open = await proxy(new NextRequest("https://example.test/research"));
    expect(open.status).toBe(200);

    process.env.SITE_PASSWORD = "pw";
    const page = await proxy(new NextRequest("https://example.test/research?book=all"));
    expect(page.status).toBe(307);
    expect(page.headers.get("location")).toBe("https://example.test/login?next=%2Fresearch%3Fbook%3Dall");
    const api = await proxy(new NextRequest("https://example.test/api/dashboard"));
    expect(api.status).toBe(401);
    expect(api.headers.get("www-authenticate")).toBeNull();
    const allowed = await proxy(
      new NextRequest("https://example.test/research", { headers: { authorization: basic("owner", "pw") } })
    );
    expect(allowed.status).toBe(200);
    expect((await proxy(new NextRequest("https://example.test/login"))).status).toBe(200);
  });

  it("sends the research API token only when configured", () => {
    expect(researchAuthHeaders()).toEqual({});
    process.env.RESEARCH_API_TOKEN = "tok";
    expect(researchAuthHeaders()).toEqual({ "x-research-token": "tok" });
  });
});

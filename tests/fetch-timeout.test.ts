import http from "node:http";
import type { AddressInfo } from "node:net";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { fetchJson } from "@/lib/sports/fetch-utils";

describe("fetchJson timeout", () => {
  let server: http.Server;
  let baseUrl: string;

  beforeAll(async () => {
    server = http.createServer((request, response) => {
      response.writeHead(200, { "content-type": "application/json" });
      if (request.url === "/stall") {
        response.write('{"a":'); // headers sent, body never finishes
        return;
      }
      response.end('{"ok":true}');
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(() => {
    server.closeAllConnections();
    server.close();
  });

  it("covers a body that stalls after the headers (bug hunt M7)", async () => {
    const started = Date.now();
    await expect(fetchJson(`${baseUrl}/stall`, 200)).rejects.toThrow(/timed out/);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  it("still returns a complete body", async () => {
    await expect(fetchJson(`${baseUrl}/ok`, 2_000)).resolves.toEqual({ ok: true });
  });
});

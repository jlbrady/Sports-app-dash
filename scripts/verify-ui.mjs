#!/usr/bin/env node
/**
 * Browser automation probe for local UI verification (Chromium over the DevTools protocol).
 *
 * Playwright is not available in this environment, so this script drives an already-running
 * Chromium instance directly: it navigates, clicks, scrolls, screenshots and records console
 * messages, failed requests and DOM facts.
 *
 * Usage:
 *   chromium --headless=new --no-sandbox --remote-debugging-port=9222 --user-data-dir=/tmp/probe about:blank &
 *   node scripts/verify-ui.mjs scenarios      # list built-in scenarios
 *   node scripts/verify-ui.mjs full           # every route, current viewport
 *   node scripts/verify-ui.mjs interactions   # click through controls on each route
 *   node scripts/verify-ui.mjs url http://localhost:3000/research
 *
 * Environment:
 *   PROBE_ENDPOINT  DevTools endpoint (default http://127.0.0.1:9222)
 *   PROBE_BASE      Base URL for scenarios (default http://localhost:3000)
 *   PROBE_OUT_DIR   Screenshot/report directory (default ./tmp-ui-verify)
 *   PROBE_WIDTH     Viewport width (default 1440)   PROBE_HEIGHT (default 1000)
 *   PROBE_HOLD_MS   Settle time after navigation (default 3500)
 *   PROBE_MOBILE    "1" to emulate a mobile viewport
 *   PROBE_BASIC_AUTH "user:password", required when SITE_PASSWORD is set (owner decision
 *                   2026-12-11: every page and API needs sign-in; signed out, every route
 *                   lands on /login). "guest:guest" reads everything; "live-toggle" needs the
 *                   owner and also types the password part into the arm dialog
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const endpoint = process.env.PROBE_ENDPOINT ?? "http://127.0.0.1:9222";
const base = (process.env.PROBE_BASE ?? "http://localhost:3000").replace(/\/$/, "");
const outDir = process.env.PROBE_OUT_DIR ?? "tmp-ui-verify";
const width = Number(process.env.PROBE_WIDTH ?? 1440);
const height = Number(process.env.PROBE_HEIGHT ?? 1000);
const holdMs = Number(process.env.PROBE_HOLD_MS ?? 3500);
const mobile = process.env.PROBE_MOBILE === "1";
const viewportTag = `${width}x${height}${mobile ? "-mobile" : ""}`;

const ROUTES = [
  "/",
  "/research",
  "/research/edges",
  "/research/explorer",
  "/research/history",
  "/research/observations",
  "/research/trades",
  "/research/performance",
  "/live",
  "/system"
];

const basicAuth = process.env.PROBE_BASIC_AUTH ?? "";
const sitePassword = basicAuth.slice(basicAuth.indexOf(":") + 1);

const scenarios = {
  full: ROUTES.map((route) => ({
    name: route.replaceAll("/", "_") || "root",
    steps: [{ action: "goto", url: `${base}${route}` }]
  })),
  // Real-money switch against a LOCAL backend only (backend docs/LIVE_TRADING.md): open the
  // arm dialog, enter the password, confirm, then switch back to Paper.
  "live-toggle": [
    {
      name: "live-toggle",
      steps: [
        { action: "goto", url: `${base}/live` },
        { action: "clickText", selector: "[aria-label='Trading mode'] button", text: "Live", label: "open-arm-dialog" },
        { action: "type", selector: "input[type='password']", text: sitePassword, label: "type-password" },
        { action: "click", selector: "[role='dialog'] input[type='checkbox']", label: "confirm-limits" },
        { action: "clickText", selector: "[role='dialog'] button", text: "Turn on real money", label: "arm", ms: 2500 },
        { action: "clickText", selector: "[aria-label='Trading mode'] button", text: "Paper", label: "disarm", ms: 2500 }
      ]
    }
  ],
  interactions: [
    {
      name: "board-controls",
      steps: [
        { action: "goto", url: `${base}/` },
        { action: "clickText", selector: "button", text: "NCAA Football", label: "filter-football" },
        { action: "clickText", selector: "button", text: "NBA", label: "filter-nba" },
        { action: "clickText", selector: "button", text: "All feeds", label: "filter-all" },
        { action: "clickText", selector: "button", text: "Force refresh", label: "force-refresh" },
        { action: "wait", ms: 4000 }
      ]
    },
    {
      name: "research-controls",
      steps: [
        { action: "goto", url: `${base}/research` },
        { action: "expandFirstRow", label: "expand-row" },
        { action: "selectOption", fieldIndex: 3, optionText: "Active", label: "status-filter" },
        { action: "selectOption", fieldIndex: 2, optionText: "≥ 3% EV", label: "min-ev-filter" },
        { action: "selectOption", fieldIndex: 1, optionText: "NHL", label: "league-filter" },
        { action: "click", selector: 'a[href="/research/history"]', label: "tab-history" },
        { action: "wait", ms: 2500 },
        { action: "click", selector: 'a[href="/research/trades"]', label: "tab-trades" },
        { action: "wait", ms: 2500 },
        { action: "selectOption", fieldIndex: 2, optionText: "Won", label: "trade-status-filter" },
        { action: "click", selector: 'a[href="/research/performance"]', label: "tab-performance" },
        { action: "wait", ms: 2500 }
      ]
    }
  ]
};

const args = process.argv.slice(2);
const mode = args[0] ?? "full";

if (mode === "scenarios") {
  console.log(Object.keys(scenarios).join("\n"));
  process.exit(0);
}

const socketTargets = await (await fetch(`${endpoint}/json/list`)).json();
const pageTarget = socketTargets.find((target) => target.type === "page");

if (!pageTarget?.webSocketDebuggerUrl) {
  console.error("no page target on the DevTools endpoint (is Chromium running?)");
  process.exit(1);
}

const socket = new WebSocket(pageTarget.webSocketDebuggerUrl);
let nextId = 0;
const pending = new Map();
let events = [];

socket.addEventListener("message", (message) => {
  const payload = JSON.parse(message.data);

  if (payload.id && pending.has(payload.id)) {
    pending.get(payload.id)(payload.result);
    pending.delete(payload.id);
    return;
  }

  if (payload.method) {
    events.push(payload);
  }
});

await new Promise((resolve, reject) => {
  socket.addEventListener("open", resolve, { once: true });
  socket.addEventListener("error", reject, { once: true });
});

function send(method, params = {}) {
  const id = ++nextId;
  socket.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve) => pending.set(id, resolve));
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function evaluate(expression) {
  const result = await send("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true
  });

  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.text ?? "evaluate failed");
  }

  return result.result?.value;
}

async function clickSelector(selector, text) {
  const rect = await evaluate(`(() => {
    const nodes = Array.from(document.querySelectorAll(${JSON.stringify(selector)}));
    const target = ${text ? `nodes.find((node) => (node.textContent || "").includes(${JSON.stringify(text)}))` : "nodes[0]"};
    if (!target) return null;
    target.scrollIntoView({ block: "center" });
    const box = target.getBoundingClientRect();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  })()`);

  if (!rect) {
    return false;
  }

  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: rect.x, y: rect.y });
  await send("Input.dispatchMouseEvent", {
    type: "mousePressed",
    x: rect.x,
    y: rect.y,
    button: "left",
    clickCount: 1
  });
  await send("Input.dispatchMouseEvent", {
    type: "mouseReleased",
    x: rect.x,
    y: rect.y,
    button: "left",
    clickCount: 1
  });

  return true;
}

async function capture(name) {
  const file = path.join(outDir, `${name}-${viewportTag}.png`);
  const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
  await writeFile(file, Buffer.from(shot.data, "base64"));
  return file;
}

function collectDiagnostics() {
  const requestUrls = new Map();
  const consoleMessages = [];
  const networkFailures = [];
  const badResponses = [];

  for (const event of events) {
    if (event.method === "Network.requestWillBeSent") {
      requestUrls.set(event.params.requestId, event.params.request.url);
    }

    if (event.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(event.params.type)) {
      consoleMessages.push({
        kind: event.params.type,
        text: event.params.args.map((arg) => arg.value ?? arg.description ?? arg.type).join(" ")
      });
    }

    if (event.method === "Runtime.exceptionThrown") {
      consoleMessages.push({
        kind: "exception",
        text: event.params.exceptionDetails?.exception?.description ?? event.params.exceptionDetails?.text
      });
    }

    if (event.method === "Network.loadingFailed" && !event.params.canceled) {
      networkFailures.push({
        type: event.params.type,
        error: event.params.errorText,
        url: requestUrls.get(event.params.requestId) ?? "?"
      });
    }

    if (event.method === "Network.responseReceived" && event.params.response.status >= 400) {
      badResponses.push({ status: event.params.response.status, url: event.params.response.url });
    }
  }

  return {
    consoleMessages: dedupe(consoleMessages, (item) => `${item.kind}:${item.text}`),
    networkFailures: dedupe(networkFailures, (item) => `${item.error}:${item.url}`),
    badResponses: dedupe(badResponses, (item) => `${item.status}:${item.url}`)
  };
}

function dedupe(items, key) {
  const seen = new Set();

  return items.filter((item) => {
    const value = key(item);

    if (seen.has(value)) {
      return false;
    }

    seen.add(value);
    return true;
  });
}

async function domFacts() {
  return JSON.parse(
    await evaluate(`JSON.stringify({
      url: location.pathname + location.search,
      title: document.title,
      h1: document.querySelector("h1")?.textContent?.trim() ?? null,
      mainId: document.querySelector("main")?.id ?? null,
      navLinks: Array.from(document.querySelectorAll("nav a")).map((a) => ({
        label: a.textContent?.trim(), href: a.getAttribute("href"), current: a.getAttribute("aria-current")
      })),
      headings: Array.from(document.querySelectorAll("h1,h2,h3")).map((h) => h.textContent?.trim()).slice(0, 14),
      tableCount: document.querySelectorAll("table").length,
      rowCount: document.querySelectorAll("tbody tr").length,
      buttons: Array.from(document.querySelectorAll("button")).map((b) => b.textContent?.trim()).filter(Boolean).slice(0, 16),
      emptyMessages: Array.from(document.querySelectorAll("p")).map((p) => p.textContent?.trim())
        .filter((t) => t && /no .*(match|game|opportunit|trade|returned)/i.test(t)).slice(0, 4),
      clipped: Array.from(document.querySelectorAll(".MuiTableContainer-root"))
        .map((el) => ({ scrollWidth: el.scrollWidth, clientWidth: el.clientWidth }))
        .filter((box) => box.scrollWidth > box.clientWidth + 2).length,
      overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
      docHeight: document.documentElement.scrollHeight,
      visibleText: document.body.innerText.replace(/\\s+/g, " ").slice(0, 900)
    })`)
  );
}

async function runStep(step, index) {
  const label = step.label ?? `${step.action}-${index}`;
  let ok = true;

  switch (step.action) {
    case "goto":
      await send("Page.navigate", { url: step.url });
      await sleep(holdMs);
      break;
    case "wait":
      await sleep(step.ms ?? 500);
      break;
    case "click":
    case "clickText":
      ok = await clickSelector(step.selector ?? "*", step.text);
      await sleep(step.ms ?? 600);
      break;
    case "expandFirstRow": {
      const rect = await evaluate(`(() => {
        const button = Array.from(document.querySelectorAll("tbody button[aria-label^='Expand']"))[0];
        if (!button) return null;
        button.scrollIntoView({ block: "center" });
        const box = button.getBoundingClientRect();
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      })()`);
      if (rect) {
        await send("Input.dispatchMouseEvent", { type: "mousePressed", x: rect.x, y: rect.y, button: "left", clickCount: 1 });
        await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: rect.x, y: rect.y, button: "left", clickCount: 1 });
      }
      ok = Boolean(rect);
      await sleep(step.ms ?? 700);
      break;
    }
    case "selectOption": {
      const fieldRect = await evaluate(`(() => {
        const fields = Array.from(document.querySelectorAll(".MuiInputBase-root"));
        const field = fields[${step.fieldIndex ?? 0}];
        if (!field) return null;
        const control = field.querySelector("[role='combobox'], .MuiSelect-select") ?? field;
        control.scrollIntoView({ block: "center" });
        const box = control.getBoundingClientRect();
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      })()`);

      if (fieldRect) {
        await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: fieldRect.x, y: fieldRect.y });
        await send("Input.dispatchMouseEvent", { type: "mousePressed", x: fieldRect.x, y: fieldRect.y, button: "left", clickCount: 1 });
        await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: fieldRect.x, y: fieldRect.y, button: "left", clickCount: 1 });
      }

      await sleep(600);
      const optionRect = await evaluate(`(() => {
        const option = Array.from(document.querySelectorAll("[role='option'], .MuiMenuItem-root"))
          .find((node) => (node.textContent || "").includes(${JSON.stringify(step.optionText ?? "")}));
        if (!option) return null;
        const box = option.getBoundingClientRect();
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      })()`);

      if (optionRect) {
        await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: optionRect.x, y: optionRect.y });
        await send("Input.dispatchMouseEvent", { type: "mousePressed", x: optionRect.x, y: optionRect.y, button: "left", clickCount: 1 });
        await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: optionRect.x, y: optionRect.y, button: "left", clickCount: 1 });
      }

      ok = Boolean(fieldRect) && Boolean(optionRect);
      await sleep(step.ms ?? 700);
      break;
    }
    case "scroll":
      await evaluate(
        `window.scrollTo({ top: ${step.top ?? "document.body.scrollHeight"}, behavior: "instant" })`
      );
      await sleep(step.ms ?? 400);
      break;
    case "type": {
      ok = Boolean(
        await evaluate(`(() => {
          const field = document.querySelector(${JSON.stringify(step.selector)});
          if (!field) return false;
          field.focus();
          return true;
        })()`)
      );
      if (ok) await send("Input.insertText", { text: step.text ?? "" });
      await sleep(step.ms ?? 300);
      break;
    }
    case "screenshot":
      await capture(step.name ?? label);
      break;
    default:
      ok = false;
  }

  return { label, ok };
}

async function runCase(testCase) {
  events = [];
  const steps = [];
  const screenshots = [];

  for (const [stepIndex, step] of testCase.steps.entries()) {
    const result = await runStep(step, stepIndex);
    steps.push(result);
    screenshots.push(await capture(`${testCase.name}-${stepIndex}-${result.label}`));
  }

  const report = {
    name: testCase.name,
    viewport: viewportTag,
    steps,
    facts: await domFacts(),
    ...collectDiagnostics(),
    screenshots: screenshots.slice(-3)
  };

  console.log(JSON.stringify(report, null, 2));
  return report;
}

await send("Runtime.enable");
await send("Log.enable");
await send("Page.enable");
await send("Network.enable");
if (basicAuth) {
  await send("Network.setExtraHTTPHeaders", {
    headers: { Authorization: `Basic ${Buffer.from(basicAuth).toString("base64")}` }
  });
}
await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
await mkdir(outDir, { recursive: true });

const cases =
  mode === "url"
    ? args.slice(1).map((url, index) => ({ name: `url-${index}`, steps: [{ action: "goto", url }] }))
    : scenarios[mode];

if (!cases) {
  console.error(`unknown scenario "${mode}" — available: ${Object.keys(scenarios).join(", ")}`);
  process.exit(1);
}

const reports = [];

for (const testCase of cases) {
  reports.push(await runCase(testCase));
}

await writeFile(
  path.join(outDir, `report-${mode}-${viewportTag}.json`),
  JSON.stringify(reports, null, 2)
);
socket.close();

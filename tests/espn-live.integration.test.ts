import { describe, expect, it } from "vitest";

import { fetchEspnSnapshot } from "@/lib/sports/sources/espn";
import { fetchMgoBlueSnapshot, parseMgoBlueGames } from "@/lib/sports/sources/mgoblue";
import { getDashboardPayload } from "@/lib/sports/service";

// Network-dependent: run with ESPN_LIVE=1 npx vitest run tests/espn-live.integration.test.ts
const runLive = process.env.ESPN_LIVE === "1";

describe.skipIf(!runLive)("live espn source check", () => {
  it("returns candidates and season context for the tracked teams", async () => {
    const snapshot = await fetchEspnSnapshot(new Date());

    console.log("source:", snapshot.source, "stale:", snapshot.stale);

    for (const [teamKey, candidate] of Object.entries(snapshot.candidates)) {
      console.log(
        JSON.stringify({
          teamKey,
          state: candidate?.state ?? null,
          opponent: candidate?.opponent ?? null,
          startTime: candidate?.startTime ?? null,
          score: candidate?.score ?? null,
          broadcasts: candidate?.broadcasts.map((broadcast) => broadcast.name) ?? [],
          context: candidate?.context ?? null
        })
      );
    }

    expect(Object.keys(snapshot.candidates).length).toBeGreaterThan(0);
  }, 60_000);

  it("parses the live mgoblue football schedule page", async () => {
    if (process.env.PROBE_MGOBLUE === "1") {
      const { fetchText } = await import("@/lib/sports/fetch-utils");
      const { htmlToLines } = await import("@/lib/sports/text-utils");
      const html = await fetchText("https://mgoblue.com/sports/football/schedule", 20_000);
      const lines = htmlToLines(html);

      const mbbHtml = await fetchText("https://mgoblue.com/sports/mbball/schedule", 20_000);
      const mbbLines = htmlToLines(mbbHtml);
      console.log(
        "probe mbb:",
        JSON.stringify({
          bytes: mbbHtml.length,
          rawNewlines: (mbbHtml.match(/\n/g) ?? []).length,
          lines: mbbLines.length,
          combinedDateish: mbbLines.filter((line) =>
            /^[A-Z][a-z]{2}\s+\d{1,2}\([A-Za-z]{3}\)/.test(line)
          ).length,
          longestLine: Math.max(...mbbLines.map((line) => line.length))
        })
      );
      console.log("probe mbb sample line:", JSON.stringify(mbbLines[10]?.slice(0, 200)));

      const cheerio = await import("cheerio");
      const loadPage = cheerio.load;

      for (const [label, page] of [
        ["football", html],
        ["mbb", mbbHtml]
      ] as const) {
        const $ = loadPage(page);
        const cards = $('[data-test-id*="game-card"]').filter((_, el) => {
          const id = $(el).attr("data-test-id") ?? "";
          return id.endsWith("__root") || id.includes("standard__card") || id.includes("game-card-standard__");
        });
        console.log(`probe ${label} card-ish count:`, cards.length);
        const first = cards.first();
        console.log(
          `probe ${label} first card test-id:`,
          JSON.stringify(first.attr("data-test-id"))
        );
        console.log(
          `probe ${label} descendant test-ids:`,
          JSON.stringify(
            first
              .find("[data-test-id]")
              .map((_, el) => $(el).attr("data-test-id"))
              .get()
              .slice(0, 24)
          )
        );
        console.log(
          `probe ${label} first card text:`,
          JSON.stringify(first.text().slice(0, 260))
        );

        for (const cardIndex of [0, 1, 2]) {
          const card = cards.eq(cardIndex);

          if (card.length === 0) {
            continue;
          }

          console.log(
            `probe ${label} card ${cardIndex}:`,
            JSON.stringify({
              eventInfo: card
                .find('[data-test-id$="header-team-event-info"]')
                .first()
                .text(),
              opponent: card.find('[data-test-id$="team-opponent-link"]').first().text(),
              facility: card
                .find('[data-test-id$="facility-and-location__standard-facility-title"]')
                .first()
                .text(),
              location: card
                .find('[data-test-id$="facility-and-location__standard-location-details"]')
                .first()
                .text(),
              tv: card.find('[data-test-id$="header-tv-and-radio"]').first().text().slice(0, 80),
              dateDetails: card.find('[data-test-id$="header-game-date-details"]').first().text(),
              date: card.find('[data-test-id$="header-game-date"]').first().text(),
              time: card.find('[data-test-id$="header-game-time"]').first().text(),
              score: card.find('[data-test-id$="header-game-team-score"]').first().text(),
              stamp: card.find('[data-test-id="s-stamp__root"]').first().text()
            })
          );
        }
      }

      console.log("probe html bytes:", html.length, "lines:", lines.length);
      console.log("probe raw newlines:", (html.match(/\n/g) ?? []).length);
      console.log("probe html head:", JSON.stringify(html.slice(0, 300)));
      console.log("probe has Game Info in raw html:", html.includes("Game Info"));
      const { load } = await import("cheerio");
      const $ = load(html);
      console.log(
        "probe cheerio:",
        JSON.stringify({
          allNodes: $("*").length,
          bodyHtml: $("body").html()?.length ?? 0,
          testIds: $("[data-test-id]").length,
          templates: $("template").length,
          scripts: $("script").length,
          gameCards: $('[data-test-id*="game-card"]').length,
          gameInfoText: $('*:contains("Game Info")').length
        })
      );
      console.log("probe 'Game Info' count:", lines.filter((line) => line === "Game Info").length);
      const idx = lines.indexOf("Game Info");
      console.log("probe sample:", JSON.stringify(lines.slice(idx, idx + 16)));
    }

    const snapshot = await fetchMgoBlueSnapshot(new Date());

    console.log("mgoblue football:", JSON.stringify(snapshot.candidates["michigan-football"]));
    console.log("mgoblue basketball:", JSON.stringify(snapshot.candidates["michigan-basketball"]));

    const { fetchText } = await import("@/lib/sports/fetch-utils");
    const mbbHtml = await fetchText("https://mgoblue.com/sports/mbball/schedule", 20_000);
    const mbbGames = parseMgoBlueGames(mbbHtml, new Date());

    console.log("mgoblue parsed mbb games:", mbbGames.length);
    console.log("mgoblue mbb first three:", JSON.stringify(mbbGames.slice(0, 3)));

    expect(snapshot.source).toBe("mgoblue");
    expect(snapshot.candidates["michigan-football"]?.opponent).toBeTruthy();
    expect(mbbGames.length).toBeGreaterThan(5);
  }, 60_000);

  it("reconciles a full dashboard payload from the live sources", async () => {
    const payload = await getDashboardPayload({ force: true });
    const football = payload.teams.find((team) => team.teamKey === "michigan-football");

    console.log("payload generatedAt:", payload.generatedAt);
    console.log("payload source health:", JSON.stringify(payload.sourceHealth));
    console.log("payload football:", JSON.stringify(football));
    console.log(
      "payload summary:",
      JSON.stringify(
        payload.teams.map((team) => ({
          teamKey: team.teamKey,
          state: team.state,
          sourceStatus: team.sourceStatus,
          opponent: team.opponent,
          sources: team.sources,
          record: team.seasonContext?.record ?? null,
          ranking: team.seasonContext?.ranking ?? null
        }))
      )
    );

    expect(payload.teams).toHaveLength(9);
    expect(football?.seasonContext).toBeTruthy();
  }, 90_000);
});

import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The research fixtures are byte-identical copies of the sibling Python repository's generated
 * examples (`novig-fair-value-research/api/examples/*.json`). Nothing else notices when the two
 * trees drift, so this pins the copy.
 *
 * It is skipped when the sibling repository is absent (CI, Vercel) because only a machine that
 * holds both trees can compare them. Point `RESEARCH_BACKEND_EXAMPLES` at another checkout to
 * check a different copy.
 */
const explicitExamplesDir = process.env.RESEARCH_BACKEND_EXAMPLES;
const examplesDir =
  explicitExamplesDir ??
  path.resolve(process.cwd(), "..", "..", "novig-fair-value-research", "api", "examples");

const pairs: Array<[string, string]> = [
  ["health.json", "health.json"],
  ["opportunities.json", "opportunities.json"],
  ["observations.json", "observations.json"],
  ["opportunity-detail.json", "opportunity_detail.json"],
  ["opportunity-observations.json", "opportunity_observations.json"],
  ["performance-series.json", "performance_series.json"],
  ["performance-summary.json", "performance_summary.json"],
  ["trades.json", "trades.json"]
];

const examplesAvailable = existsSync(path.join(examplesDir, "health.json"));

function fixturePath(name: string) {
  return path.resolve(process.cwd(), "lib", "research", "fixtures", name);
}

function digest(bytes: Buffer) {
  return createHash("md5").update(bytes).digest("hex");
}

// An explicit override that points nowhere is a mistake, not a missing checkout: fail loudly
// rather than skipping, or the drift check would silently stop running.
describe.skipIf(!examplesAvailable && !explicitExamplesDir)(
  "research fixtures match the backend's generated examples",
  () => {
    it("finds the generated examples", () => {
      expect(examplesAvailable).toBe(true);
    });

  it.each(pairs)("%s is a byte-identical copy of %s", (fixture, example) => {
    expect(digest(readFileSync(fixturePath(fixture)))).toBe(
      digest(readFileSync(path.join(examplesDir, example)))
    );
  });

  it("keeps the copy list complete", () => {
    const fixtureNames = pairs.map(([fixture]) => fixture);

    for (const fixture of fixtureNames) {
      expect(existsSync(fixturePath(fixture))).toBe(true);
    }
  });
  }
);

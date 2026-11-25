import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import data from "../data/reconstruction.json";
import { duration, visitLegs } from "../src/flightpath.ts";
import { planFor } from "../src/schedule.ts";

// Table padding added by the formatter does not matter.
const doc = readFileSync("docs/reconstruction.md", "utf8").replace(/ +/g, " ");

describe("reconstruction document", () => {
  it("lists every period exactly as the data has it", () => {
    for (const p of data.periods) {
      expect(doc).toContain(
        `| ${p.from} | ${p.to} | ${p.flightsPerDay} | ${p.tonnesPerFlight} | ${p.basis} |`,
      );
      expect(doc).toContain(p.why);
    }
  });

  it("is right that visits never overlap", () => {
    const visit = duration(
      visitLegs({ x: -1030, z: 1030 }, { x: 1030, z: -1030 }, { x: 0, z: 200 }),
    );
    for (const { from } of data.periods) {
      const { starts } = planFor(data, from);
      for (const [i, start] of starts.slice(1).entries()) {
        expect(start - (starts[i] ?? 0)).toBeGreaterThan(visit);
      }
    }
  });
});

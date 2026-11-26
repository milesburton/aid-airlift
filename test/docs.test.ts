import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import battle from "../data/battle.json";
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

  it("states the distribution settings as the data has them", () => {
    const d = data.distribution;
    for (const row of [
      `| Kitchens | ${d.kitchens}, within ${d.kitchenRadiusMetres} m |`,
      `| Villages | ${d.villages} |`,
      `| Truck load | ${d.truckTonnes} t |`,
      `| Speed | ${d.speedKmh} km/h |`,
      `| Ration | ${d.rationKgPerPersonDay} kg per person per day |`,
      `| Villages halted | ${d.villagesHalted.from} to ${d.villagesHalted.to} |`,
    ]) {
      expect(doc).toContain(row);
    }
    for (const a of d.assumptions) expect(doc).toContain(a.why);
  });

  it("lists every incident and the loss range as the data has them", () => {
    for (const i of data.incidents) {
      expect(doc).toContain(i.reported);
      expect(doc).toContain(i.assumed);
    }
    const { low, high, from, to, why } = data.losses;
    expect(doc).toContain(`**${low * 100}% to ${high * 100}%**, applied from ${from} to ${to}.`);
    expect(doc).toContain(why);
  });

  it("lists every key moment of the battle as the data has it", () => {
    for (const m of battle.moments) {
      expect(doc).toContain(`| ${m.title} | ${m.reported} | ${m.assumed} |`);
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

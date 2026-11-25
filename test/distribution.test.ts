import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import events from "../data/events.json";
import data from "../data/reconstruction.json";
import sources from "../data/sources.json";
import { along, foodAt, lengthOf, personDays, tripsFor } from "../src/distribution.ts";
import { BAIDOA, toLocal } from "../src/geo.ts";
import { planFor } from "../src/schedule.ts";
import { placeSites, roadFromSouthEast } from "../src/sites.ts";

const rules = data.distribution;
const p = (x: number, z: number) => ({ x, z });
const sites = {
  inbound: [p(0, 0), p(1000, 0)],
  kitchens: [[p(1000, 0), p(1000, 100)]],
  villages: [[p(1000, 0), p(5000, 0)]],
};
const day = (date: string) => tripsFor(planFor(data, date), date, 1500, sites, rules);

describe("distribution", () => {
  it("splits a 9 t load into two trucks, one to a kitchen and one to a village", () => {
    expect(day("1992-11-12").map((t) => [t.tonnes, t.kind])).toEqual([
      [4.5, "kitchen"],
      [4.5, "village"],
    ]);
  });

  it("sends nothing to villages while supplies to them were halted", () => {
    expect(new Set(day("1992-12-12").map((t) => t.kind))).toEqual(new Set(["kitchen"]));
  });

  it("accounts for every unloaded tonne at every moment", () => {
    const trips = day("1992-09-13");
    for (let time = 25_000; time < 70_000; time += 60) {
      const s = foodAt(trips, time, rules.speedKmh);
      const unloaded = trips.filter((t) => time >= t.unloaded).reduce((n, t) => n + t.tonnes, 0);
      expect(s.airstrip + s.road + s.warehouse + s.kitchen + s.village).toBeCloseTo(unloaded);
      expect(s.trucks.reduce((n, t) => n + t.tonnes, 0)).toBeCloseTo(s.road);
    }
    const end = foodAt(trips, 86_400, rules.speedKmh);
    expect(end.kitchen + end.village).toBeCloseTo(42);
  });

  it("moves along a route and stops at its end", () => {
    const route = [p(0, 0), p(10, 0), p(10, 10)];
    expect(lengthOf(route)).toBe(20);
    expect(along(route, 15)).toEqual(p(10, 5));
    expect(along(route, 99)).toEqual(p(10, 10));
    expect(along(route, -5)).toEqual(p(0, 0));
    expect(along([p(1, 1)], 5)).toEqual(p(1, 1));
    expect(() => along([], 1)).toThrow("at least one");
  });

  it("fails clearly without sites", () => {
    const none = { ...sites, kitchens: [] };
    expect(() => tripsFor(planFor(data, "1992-11-12"), "1992-11-12", 0, none, rules)).toThrow(
      "No kitchen sites",
    );
  });

  it("converts weight to people using the reported ration", () => {
    expect(personDays(9, rules.rationKgPerPersonDay)).toBe(19_823);
    // 30 lb a month.
    expect(rules.rationKgPerPersonDay).toBeCloseTo((30 * 0.45359) / 30, 3);
  });

  it("cites only known sources", () => {
    const ids = sources.map((s) => s.id);
    for (const c of rules.citations) expect(ids).toContain(c.source);
  });
});

describe("Baidoa sites from the real map", () => {
  const osm = JSON.parse(readFileSync("public/geo/baidoa/osm.json", "utf8")) as {
    ways: { kind: string; points: [number, number][] }[];
    towns: { place: string; lat: number; lon: number }[];
  };
  const local = ({ lon, lat }: { lon: number; lat: number }) => toLocal(BAIDOA, lon, lat);
  const town = osm.towns.find((t) => t.place === "city");
  if (!town) throw new Error("no town");
  const real = placeSites(
    osm.ways
      .filter((w) => w.kind === "road")
      .map((w) => w.points.map(([lon, lat]) => toLocal(BAIDOA, lon, lat))),
    local({ lon: 43.631, lat: 3.1015 }),
    local(town),
    osm.towns.filter((t) => t.place === "village").map(local),
    rules,
  );

  it("places the reported kitchens near town and six villages", () => {
    expect(real.kitchens).toHaveLength(12);
    expect(real.villages).toHaveLength(6);
    for (const route of real.kitchens) {
      const end = route.at(-1) ?? p(1e9, 1e9);
      const centre = local(town);
      expect(Math.hypot(end.x - centre.x, end.z - centre.z)).toBeLessThanOrEqual(1200);
    }
    expect(lengthOf(real.inbound)).toBeGreaterThan(2000);
    expect(lengthOf(real.inbound)).toBeLessThan(8000);
  });

  it("finds a road in from the south-east, long enough to hold an ambush 3 km out", () => {
    const centre = local(town);
    const road = roadFromSouthEast(
      osm.ways
        .filter((w) => w.kind === "road")
        .map((w) => w.points.map(([lon, lat]) => toLocal(BAIDOA, lon, lat))),
      centre,
    );
    const edge = road[0] ?? centre;
    expect(edge.x).toBeGreaterThan(centre.x);
    expect(edge.z).toBeGreaterThan(centre.z);
    expect(lengthOf(road)).toBeGreaterThan(5000);
  });

  it("finishes each flight's deliveries before the next flight arrives", () => {
    for (const { date } of events) {
      const plan = planFor(data, date);
      const trips = tripsFor(plan, date, 1600, real, rules);
      for (const trip of trips) {
        const next = plan.starts.find((s) => s > trip.unloaded);
        if (next !== undefined) expect(trip.arrives).toBeLessThan(next);
      }
    }
  });
});

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import data from "../data/battle.json";
import events from "../data/events.json";
import places from "../data/places.json";
import sources from "../data/sources.json";
import {
  type Battle,
  battleAt,
  formatBattleTime,
  MOMENT_UNITS,
  momentsOf,
  placeKnown,
  type Setting,
  timeAt,
} from "../src/battle.ts";
import { MOGADISHU, toLocal } from "../src/geo.ts";
import { roadRoutes } from "../src/sites.ts";

const battle = data as unknown as Battle;
const osm = JSON.parse(readFileSync("public/geo/mogadishu/osm.json", "utf8")) as {
  ways: { kind: string; points: [number, number][] }[];
};
const marked = Object.fromEntries(
  places.map((p) => [p.id, toLocal(MOGADISHU, p.lon, p.lat)] as const),
);
const midpoints = Object.fromEntries(
  Object.entries(battle.waypoints).map(([name, [a = "", b = ""]]) => [
    name,
    {
      x: ((marked[a]?.x ?? 0) + (marked[b]?.x ?? 0)) / 2,
      z: ((marked[a]?.z ?? 0) + (marked[b]?.z ?? 0)) / 2,
    },
  ]),
);
const all = { ...marked, ...midpoints };
const setting: Setting = {
  places: all,
  route: roadRoutes(
    osm.ways
      .filter((w) => w.kind === "road")
      .map((w) => w.points.map(([lon, lat]) => toLocal(MOGADISHU, lon, lat))),
    all,
  ),
};
const entries = ["battle-mogadishu", "battle-relief"] as const;
const at = (event: string, moment: string, into = 0) => {
  const index = momentsOf(battle, event).findIndex((m) => m.id === moment);
  return battleAt(battle, event, index * MOMENT_UNITS + into, setting);
};
const heli = (scene: ReturnType<typeof at>, id: string) =>
  scene.helicopters.find((h) => h.id === id);

describe("battle data", () => {
  it("has sourced moments, in time order, for both entries", () => {
    const ids = sources.map((s) => s.id);
    for (const event of entries) {
      expect(events.map((e) => e.id)).toContain(event);
      const moments = momentsOf(battle, event);
      expect(moments.length).toBeGreaterThan(3);
      for (const [i, m] of moments.entries()) {
        expect(m.time).toBeGreaterThan(moments[i - 1]?.time ?? 0);
        expect(m.citations.length).toBeGreaterThan(0);
        for (const c of m.citations) expect(ids).toContain(c.source);
        expect(m.assumed.length).toBeGreaterThan(10);
      }
      expect(battle.ends[event]).toBeGreaterThan(moments.at(-1)?.time ?? 0);
    }
  });

  it("uses the reported times of the two crashes", () => {
    const times = battle.helicopters.map((h) => [h.id, h.downAt && formatBattleTime(h.downAt)]);
    expect(times).toContainEqual(["super-61", "3 October, 16:20"]);
    expect(times).toContainEqual(["super-64", "3 October, 16:40"]);
  });
});

describe("battle playback", () => {
  it("starts at the airport with the first helicopter", () => {
    const start = at("battle-mogadishu", "launch");
    expect(start.helicopters.map((h) => h.id)).toEqual(["super-61"]);
    expect(heli(start, "super-61")?.x).toBeCloseTo(all.airport?.x ?? 0);
    expect(start.vehicles.length).toBeLessThanOrEqual(12);
  });

  it("brings each helicopter down at its crash site and leaves it there", () => {
    const first = heli(at("battle-mogadishu", "super-61-down"), "super-61");
    expect(first).toMatchObject({ downed: true, agl: 0, ...all["crash-1"] });
    const later = heli(at("battle-mogadishu", "overrun", 90), "super-61");
    expect(later).toMatchObject({ downed: true, ...all["crash-1"] });
    const second = heli(at("battle-mogadishu", "super-64-down"), "super-64");
    expect(second).toMatchObject({ downed: true, ...all["crash-2"] });
  });

  it("moves helicopters without jumps", () => {
    for (const event of entries) {
      const total = momentsOf(battle, event).length * MOMENT_UNITS;
      let previous = battleAt(battle, event, 0, setting).helicopters;
      for (let units = 1; units <= total; units++) {
        const next = battleAt(battle, event, units, setting).helicopters;
        for (const h of next) {
          const was = previous.find((p) => p.id === h.id);
          if (was) expect(Math.hypot(h.x - was.x, h.z - was.z)).toBeLessThan(200);
        }
        previous = next;
      }
    }
  });

  it("keeps armed groups, troops and residents as separate areas", () => {
    const kinds = new Set(at("battle-mogadishu", "overrun").areas.map((a) => a.kind));
    expect(kinds).toEqual(new Set(["residents", "armed", "troops"]));
    expect(at("battle-mogadishu", "launch").areas.map((a) => a.kind)).toEqual(["residents"]);
  });

  it("drives the relief column to the first wreck and then the stadium", () => {
    expect(at("battle-relief", "relief-out", 50).vehicles.length).toBeGreaterThan(10);
    const end = battleAt(battle, "battle-relief", 400, setting);
    expect(formatBattleTime(end.time)).toBe("4 October, 06:40");
    const head = end.vehicles[0];
    expect(head).toEqual(all.stadium);
  });

  it("does not label a crash site before the crash", () => {
    expect(placeKnown(battle, "super-61", 979)).toBe(false);
    expect(placeKnown(battle, "super-61", 980)).toBe(true);
    expect(placeKnown(battle, "super-68", 5000)).toBe(false);
    expect(placeKnown(battle, undefined, 0)).toBe(true);
  });

  it("clamps time to the entry and rejects an entry with no moments", () => {
    expect(timeAt(battle, "battle-mogadishu", -5)).toBe(932);
    expect(timeAt(battle, "battle-mogadishu", 1e6)).toBe(battle.ends["battle-mogadishu"]);
    expect(() => battleAt(battle, "none", 0, setting)).toThrow("No battle moments");
    expect(() => setting.route("airport", "nowhere")).toThrow("Unknown place");
    expect(() => battleAt(battle, "battle-mogadishu", 0, { ...setting, places: {} })).toThrow(
      "Unknown place",
    );
  });
});

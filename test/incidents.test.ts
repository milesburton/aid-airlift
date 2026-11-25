import { describe, expect, it } from "vitest";
import events from "../data/events.json";
import data from "../data/reconstruction.json";
import sources from "../data/sources.json";
import { type Incident, lastMetres, type Setting, sceneAt, secondsOf } from "../src/incidents.ts";
import { reaching } from "../src/losses.ts";

const incidents = data.incidents as unknown as readonly Incident[];
const setting: Setting = {
  road: [
    { x: 9000, z: 0 },
    { x: 0, z: 0 },
  ],
  town: { x: 0, z: 0 },
  airstrip: { x: -3000, z: 0 },
};
const find = (event: string) => {
  const found = incidents.find((i) => i.event === event);
  if (!found) throw new Error(event);
  return found;
};
const ambush = find("convoy-ambush");

describe("incidents", () => {
  it("each belong to a sourced event and say what is reported and assumed", () => {
    for (const incident of data.incidents) {
      expect(events.map((e) => e.id)).toContain(incident.event);
      expect(incident.reported.length).toBeGreaterThan(20);
      expect(incident.assumed.length).toBeGreaterThan(20);
    }
  });

  it("uses the reported convoy of about 30 trucks with 8 taken", () => {
    expect(ambush).toMatchObject({ trucks: 30, taken: 8 });
  });

  it("starts with no gunmen, then halts the convoy 3 km out", () => {
    const early = sceneAt(ambush, setting, 60);
    expect(early.gunmen).toEqual([]);
    expect(early.taken).toBe(0);
    // Shown from 6 km out, so 3 km at 20 km/h.
    const halted = sceneAt(ambush, setting, 540 + 1);
    expect(halted.gunmen).toHaveLength(12);
    // The marked area is centred on the convoy, halted with its head 3 km out.
    expect(halted.area.centre.x).toBeCloseTo(3900);
  });

  it("takes exactly eight trucks and lets the other 22 arrive", () => {
    const end = secondsOf(ambush, setting);
    const mid = sceneAt(ambush, setting, 540 + 300);
    expect(mid.takenTrucks).toHaveLength(8);
    expect(mid.trucks.length + mid.arrived).toBe(22);
    expect(sceneAt(ambush, setting, end + 1)).toMatchObject({ taken: 8, arrived: 22 });
    expect(sceneAt(ambush, setting, end + 5000).gunmen).toEqual([]);
  });

  it("moves the gunmen smoothly as the trucks are taken", () => {
    const middle = (time: number) => {
      const { gunmen } = sceneAt(ambush, setting, time);
      return gunmen.reduce((total, g) => total + g.x / gunmen.length, 0);
    };
    const release = 540 + 4 * 60;
    expect(Math.abs(middle(release + 1) - middle(release - 1))).toBeLessThan(60);
  });

  it("keeps gunmen inside the marked area", () => {
    for (const incident of incidents.filter((i) => i.kind !== "ambush")) {
      for (let time = 0; time <= secondsOf(incident, setting); time += 97) {
        const { area, gunmen } = sceneAt(incident, setting, time);
        expect(gunmen.length).toBeGreaterThan(0);
        for (const g of gunmen) {
          const gap = Math.hypot(g.x - area.centre.x, g.z - area.centre.z);
          expect(gap).toBeLessThanOrEqual(area.radius);
        }
      }
    }
  });

  it("shows fire only in fighting, and nothing before the start", () => {
    expect(sceneAt(find("gunfight"), setting, 100).shots.length).toBeGreaterThan(0);
    expect(sceneAt(find("flights-suspended"), setting, 100).shots).toEqual([]);
    expect(sceneAt(find("gunfight"), setting, -1)).toMatchObject({ gunmen: [], shots: [] });
    expect(sceneAt(find("racket"), setting, 1).area.centre).toEqual(setting.airstrip);
  });
});

describe("lastMetres", () => {
  const route = [
    { x: 0, z: 0 },
    { x: 10, z: 0 },
    { x: 30, z: 0 },
  ];

  it("keeps only the end of a route, or all of a short one", () => {
    expect(lastMetres(route, 25)).toEqual([{ x: 5, z: 0 }, route[1], route[2]]);
    expect(lastMetres(route, 99)).toEqual(route);
  });
});

describe("losses", () => {
  const { losses } = data;

  it("gives a range from the two conflicting reports", () => {
    const range = reaching(100, "1992-09-13", losses);
    expect(range?.least).toBeCloseTo(20);
    expect(range?.most).toBeCloseTo(70);
  });

  it("gives nothing outside the dates the reports are applied to", () => {
    expect(reaching(100, "1992-12-16", losses)).toBeUndefined();
    expect(reaching(100, "1992-08-01", losses)).toBeUndefined();
  });

  it("cites known sources", () => {
    for (const c of losses.citations) expect(sources.map((s) => s.id)).toContain(c.source);
  });
});

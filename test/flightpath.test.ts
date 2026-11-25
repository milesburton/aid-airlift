import { describe, expect, it } from "vitest";
import { duration, PROFILE, poseAt, turnBetween, visitLegs } from "../src/flightpath.ts";

const legs = visitLegs({ x: -1000, z: 1000 }, { x: 1000, z: -1000 }, { x: 200, z: 100 });
const total = duration(legs);
const samples = Array.from({ length: Math.floor(total) }, (_, s) => poseAt(legs, s));

describe("a visit", () => {
  it("is continuous in position and heading", () => {
    legs.slice(1).forEach((leg, i) => {
      const previous = legs[i];
      expect(leg.from.x).toBeCloseTo(previous?.to.x ?? 0);
      expect(leg.from.z).toBeCloseTo(previous?.to.z ?? 0);
      expect(leg.from.agl).toBeCloseTo(previous?.to.agl ?? 0);
      expect(turnBetween(previous?.headingTo ?? 0, leg.headingFrom)).toBeCloseTo(0, 1);
      expect(leg.seconds).toBeGreaterThan(0);
    });
  });

  it("starts in the air, parks to unload and leaves climbing", () => {
    const first = poseAt(legs, 0);
    expect(first).toMatchObject({ phase: "approach", gearDown: true });
    expect(first?.agl).toBeCloseTo(270, 0);
    const parked = samples.find((p) => p?.phase === "unloading");
    expect(parked).toMatchObject({ x: 200, z: 100, agl: 0, rampOpen: true });
    const last = poseAt(legs, total - 0.001);
    expect(last).toMatchObject({ phase: "departing", gearDown: false });
    expect(last?.agl).toBeCloseTo(PROFILE.climbHeight, 0);
    expect(last?.pitch).toBeGreaterThan(0);
  });

  it("stays on the ground while taxiing", () => {
    expect(samples.filter((p) => p?.phase.startsWith("taxiing")).every((p) => p?.agl === 0)).toBe(
      true,
    );
  });

  it("takes about half an hour", () => {
    expect(total / 60).toBeGreaterThan(25);
    expect(total / 60).toBeLessThan(40);
  });

  it("is out of view before it starts and after it ends", () => {
    expect(poseAt(legs, -1)).toBeUndefined();
    expect(poseAt(legs, total + 1)).toBeUndefined();
  });
});

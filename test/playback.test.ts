import { describe, expect, it } from "vitest";
import {
  activeVisit,
  advance,
  deliveredBy,
  enter,
  formatClock,
  HOLD_SECONDS,
  READING_SECONDS,
  TRUCK_BOOST,
  UNLOADING_BOOST,
} from "../src/playback.ts";
import type { DayPlan } from "../src/schedule.ts";

const plan = (...starts: number[]): DayPlan => ({
  starts,
  tonnesPerFlight: 9,
  basis: "assumed",
  why: "",
  citations: [],
});
const two = plan(1000, 5000);
const none = plan();
const visit = { seconds: 100, unloading: [20, 60] as const, settled: 100 };
const settings = { speed: 10, wholeDay: false, entries: 3 };
const step = (clock: number, watched: number, day = two, options = settings, held = 0) =>
  advance({ entry: 2, clock, watched, held }, 1, day, options, visit, () => none);

describe("playback", () => {
  it("starts just before the first arrival, or at 07:00", () => {
    expect(enter(0, two).clock).toBe(997);
    expect(enter(0, none).clock).toBe(25_200);
  });

  it("runs faster while unloading", () => {
    expect(step(1000, 0).clock).toBe(1010);
    const longer = { ...visit, settled: 1000 };
    const state = { entry: 2, clock: 1030, watched: 0, held: 0 };
    expect(advance(state, 1, two, settings, longer, () => none).clock).toBe(
      1030 + 10 * UNLOADING_BOOST,
    );
  });

  it("waits for the trucks, faster once the aircraft has gone", () => {
    const longer = { ...visit, settled: 1000 };
    const state = { entry: 2, clock: 1200, watched: 99, held: 0 };
    expect(advance(state, 1, two, settings, longer, () => none)).toMatchObject({
      entry: 2,
      clock: 1200 + 10 * TRUCK_BOOST,
    });
  });

  it("keeps to a fixed rate when one is given", () => {
    const fixed = { ...visit, seconds: 0, settled: 1000, boost: 1 };
    const state = { entry: 2, clock: 1200, watched: 99, held: 0 };
    expect(advance(state, 1, two, settings, fixed, () => none).clock).toBe(1210);
  });

  it("freezes on the finished result before moving on", () => {
    expect(step(1095, 99)).toEqual({ entry: 2, clock: 1100, watched: 100, held: 1 });
    expect(step(1100, 99, two, settings, HOLD_SECONDS)).toEqual(enter(0, none));
  });

  it("does not move on before there has been time to read", () => {
    expect(step(1100, 0, two, settings, HOLD_SECONDS).entry).toBe(2);
  });

  it("follows the whole day when asked, skipping the empty gap", () => {
    const next = step(1095, READING_SECONDS, two, { ...settings, wholeDay: true });
    expect(next).toMatchObject({ entry: 2, clock: 4997 });
  });

  it("waits out the reading time on days without flights", () => {
    expect(step(25_200, 0, none).entry).toBe(2);
    expect(step(25_200, READING_SECONDS, none).entry).toBe(0);
  });

  it("counts a load once it has been unloaded", () => {
    expect(deliveredBy(two, 1059, 60)).toBe(0);
    expect(deliveredBy(two, 5060, 60)).toBe(18);
  });

  it("finds the visit in progress and formats the time", () => {
    expect(activeVisit(two, 5001, 100)).toBe(1);
    expect(activeVisit(two, 3000, 100)).toBe(-1);
    expect(formatClock(7 * 3600 + 125)).toBe("07:02");
  });
});

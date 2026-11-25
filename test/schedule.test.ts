import { describe, expect, it } from "vitest";
import events from "../data/events.json";
import data from "../data/reconstruction.json";
import sources from "../data/sources.json";
import { planFor, scheduleProblems } from "../src/schedule.ts";

const ids = sources.map((s) => s.id);

describe("reconstructed schedule", () => {
  it("is continuous and fully sourced", () => {
    expect(scheduleProblems(data, ids)).toEqual([]);
  });

  it("uses the reported rate and load on 12 November", () => {
    const plan = planFor(data, "1992-11-12");
    expect(plan).toMatchObject({ basis: "reported", tonnesPerFlight: 9 });
    expect(plan.starts).toEqual([7 * 3600]);
  });

  it("shows nothing before the airlift, after it, or while suspended", () => {
    expect(planFor(data, "1992-06-12").why).toBe(data.before);
    expect(planFor(data, "1993-05-01").why).toBe(data.after);
    expect(planFor(data, "1992-12-10").starts).toEqual([]);
  });

  it("keeps every flight in daylight", () => {
    for (const { date } of events) {
      for (const start of planFor(data, date).starts) {
        expect(start).toBeGreaterThanOrEqual(7 * 3600);
        expect(start).toBeLessThan(16 * 3600);
      }
    }
  });

  it("reports gaps, reversed dates, unknown bases and missing sources", () => {
    const [first] = data.periods;
    if (first === undefined) throw new Error("no periods");
    const bad = {
      ...data,
      periods: [
        first,
        { ...first, from: "1993-01-02", to: "1993-01-01", basis: "guess", citations: [] },
        { ...first, from: "1993-01-02", citations: [{ source: "gone", locator: "" }] },
      ],
    };
    const found = scheduleProblems(bad, ids).join("; ");
    for (const text of ["ends before", "does not follow", "unknown basis", "no source", "gone"]) {
      expect(found).toContain(text);
    }
  });
});

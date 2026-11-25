import { describe, expect, it } from "vitest";
import { areaFor, chronological, formatDate, partOf, sceneFor } from "../src/timeline.ts";

const scenes = [{ date: "1992-12-19" }, { date: "1992-02-11" }];

describe("timeline", () => {
  it("orders by date without changing the input", () => {
    expect(chronological(scenes)[0]?.date).toBe("1992-02-11");
    expect(scenes[0]?.date).toBe("1992-12-19");
  });

  it("never shows imagery from after the date", () => {
    expect(sceneFor(scenes, "1992-12-18").date).toBe("1992-02-11");
    expect(sceneFor(scenes, "1992-12-19").date).toBe("1992-12-19");
  });

  it("falls back to the earliest scene and fails with none", () => {
    expect(sceneFor(scenes, "1990-01-01").date).toBe("1992-02-11");
    expect(() => sceneFor([], "1992-01-01")).toThrow("No imagery");
  });

  it("chooses the map for an entry", () => {
    expect(areaFor("mogadishu", "1993-10-03")).toBe("mogadishu");
    expect(areaFor("somalia", "1992-12-09")).toBe("baidoa");
    expect(areaFor("somalia", "1993-11-16")).toBe("mogadishu");
    expect(areaFor("airstrip", "1993-11-16")).toBe("baidoa");
  });

  it("divides the story at the handover to the United Nations", () => {
    expect(partOf("1993-05-03")).toContain("Part 1");
    expect(partOf("1993-05-04")).toContain("Part 2");
  });

  it("formats dates in British English", () => {
    expect(formatDate("1992-12-16")).toBe("16 December 1992");
    expect(formatDate("1992-08-01", "month")).toBe("August 1992");
    expect(formatDate("1995-01-01", "year")).toBe("1995");
  });
});

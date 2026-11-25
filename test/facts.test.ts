import { describe, expect, it } from "vitest";
import events from "../data/events.json";
import figures from "../data/figures.json";
import places from "../data/places.json";
import sources from "../data/sources.json";
import { problems, type Source } from "../src/facts.ts";
import { BAIDOA } from "../src/geo.ts";

describe("fact base", () => {
  it("follows its own sourcing rules", () => {
    expect(problems(sources, events, figures)).toEqual([]);
  });

  it("places every marker inside the mapped area", () => {
    const [west, south, east, north] = BAIDOA;
    for (const { lat, lon } of places) {
      expect(lon > west && lon < east && lat > south && lat < north).toBe(true);
    }
  });
});

describe("problems", () => {
  const source: Source = {
    id: "s",
    title: "t",
    publisher: "p",
    date: "1992",
    url: "https://example.invalid",
    access: "search-summary",
    kind: "news",
  };
  const event = {
    id: "e",
    date: "1992-09-01",
    precision: "day",
    place: "baidoa",
    title: "t",
    summary: "s",
    confidence: "reported",
    citations: [{ source: "s", locator: "" }],
  };

  it("rejects facts resting only on unread sources", () => {
    expect(problems([source], [event], [])).toEqual(["e: relies only on unread sources"]);
  });

  it("reports missing sources, bad dates, unknown confidence and duplicates", () => {
    const bad = { ...event, date: "soon", confidence: "certain", citations: [] };
    expect(problems([source, source], [bad, bad], [])).toEqual(
      expect.arrayContaining([
        "duplicate id: s",
        "duplicate id: e",
        "e: unknown confidence",
        "e: no source",
        "e: bad date",
      ]),
    );
    const orphan = { ...event, citations: [{ source: "gone", locator: "" }] };
    expect(problems([source], [orphan], [])).toContain("e: missing source gone");
  });

  it("requires two values for a disputed figure", () => {
    const figure = {
      id: "f",
      title: "t",
      confidence: "disputed",
      note: "",
      values: [{ value: "1", citations: event.citations }],
    };
    expect(problems([source], [], [figure])).toEqual(["f: disputed needs two values"]);
  });
});

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BAIDOA, heightAt, runwayEnds, sizeMetres, toLocal } from "../src/geo.ts";

describe("geography", () => {
  it("measures the Baidoa area at about 21 by 20 km", () => {
    const { width, height } = sizeMetres(BAIDOA);
    expect(width / 1000).toBeCloseTo(21.1, 1);
    expect(height / 1000).toBeCloseTo(20.0, 1);
  });

  it("puts north at negative z and east at positive x", () => {
    const [west, , , north] = BAIDOA;
    const corner = toLocal(BAIDOA, west, north);
    expect(corner.x).toBeLessThan(0);
    expect(corner.z).toBeLessThan(0);
  });

  it("interpolates heights and clamps outside the grid", () => {
    const grid = { width: 2, height: 2, values: new Float32Array([0, 10, 20, 30]) };
    expect(heightAt(grid, BAIDOA, 0, 0)).toBeCloseTo(15);
    expect(heightAt(grid, BAIDOA, -1e9, -1e9)).toBe(0);
    expect(heightAt(grid, BAIDOA, 1e9, 1e9)).toBe(30);
  });
});

describe("runway", () => {
  it("finds the two ends of the mapped Baidoa runway, about 2.9 km apart", () => {
    const { ways } = JSON.parse(readFileSync("public/geo/baidoa/osm.json", "utf8"));
    const [a, b] = runwayEnds(ways).map(([lon, lat]) => toLocal(BAIDOA, lon, lat));
    expect(a && b && a.x < b.x && a.z > b.z).toBe(true);
    expect(Math.hypot((b?.x ?? 0) - (a?.x ?? 0), (b?.z ?? 0) - (a?.z ?? 0))).toBeCloseTo(2900, -3);
  });

  it("ignores closed outlines and fails without a centre line", () => {
    const outline = {
      kind: "runway",
      points: [
        [1, 1],
        [2, 2],
        [1, 1],
      ] as const,
    };
    expect(() => runwayEnds([outline])).toThrow("no runway");
    const line = {
      kind: "runway",
      points: [
        [2, 2],
        [1, 1],
      ] as const,
    };
    expect(runwayEnds([outline, line])).toEqual([
      [1, 1],
      [2, 2],
    ]);
  });
});

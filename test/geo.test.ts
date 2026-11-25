import { describe, expect, it } from "vitest";
import { BAIDOA, heightAt, sizeMetres, toLocal } from "../src/geo.ts";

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

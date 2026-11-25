/** west, south, east, north in WGS 84 degrees. */
export type BoundingBox = readonly [number, number, number, number];

/** The area around Baidoa town and airstrip. */
export const BAIDOA: BoundingBox = [43.55, 3.02, 43.74, 3.2];

/** Central and western Mogadishu with the airport. */
export const MOGADISHU: BoundingBox = [45.27, 2, 45.38, 2.09];

const METRES_PER_DEGREE = 111_320;

/** Ground size of a box. Equirectangular, adequate for ~20 km near the equator. */
export const sizeMetres = ([west, south, east, north]: BoundingBox) => {
  const midLatitude = ((south + north) / 2) * (Math.PI / 180);
  return {
    width: (east - west) * METRES_PER_DEGREE * Math.cos(midLatitude),
    height: (north - south) * METRES_PER_DEGREE,
  };
};

/** Metres east (x) and south (z) of the centre of the box. */
export const toLocal = (box: BoundingBox, lon: number, lat: number) => {
  const [west, south, east, north] = box;
  const size = sizeMetres(box);
  return {
    x: ((lon - west) / (east - west) - 0.5) * size.width,
    z: (0.5 - (lat - south) / (north - south)) * size.height,
  };
};

export type Grid = Readonly<{ width: number; height: number; values: Float32Array }>;

/** Bilinear height at a position, clamped to the edges of the grid. */
export const heightAt = (grid: Grid, box: BoundingBox, x: number, z: number): number => {
  const size = sizeMetres(box);
  const clamp = (v: number, max: number) => Math.min(Math.max(v, 0), max);
  const column = clamp((x / size.width + 0.5) * (grid.width - 1), grid.width - 1);
  const row = clamp((z / size.height + 0.5) * (grid.height - 1), grid.height - 1);
  const c = Math.floor(column);
  const r = Math.floor(row);
  const value = (i: number, j: number) =>
    grid.values[Math.min(j, grid.height - 1) * grid.width + Math.min(i, grid.width - 1)] ?? 0;
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  return mix(
    mix(value(c, r), value(c + 1, r), column - c),
    mix(value(c, r + 1), value(c + 1, r + 1), column - c),
    row - r,
  );
};

export type LonLat = readonly [number, number];
export type Way = Readonly<{ kind: string; points: readonly LonLat[] }>;

/**
 * The two ends of the runway, south-west first. The map holds an outline (a
 * closed shape) and a centre line (open); only the centre line has two ends.
 */
export const runwayEnds = (ways: readonly Way[]): readonly [LonLat, LonLat] => {
  const ends = ways
    .filter((w) => w.kind === "runway")
    .map((w) => [w.points[0], w.points.at(-1)] as const)
    .find(([a, b]) => a && b && (a[0] !== b[0] || a[1] !== b[1]));
  const [a, b] = ends ?? [];
  if (!a || !b) throw new Error("The map data has no runway centre line");
  return a[0] < b[0] ? [a, b] : [b, a];
};

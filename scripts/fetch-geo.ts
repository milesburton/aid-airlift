/**
 * Rebuilds public/geo from public datasets.
 * Run: npm run geo (all areas) or npm run geo -- mogadishu (one area).
 */
import { mkdir, writeFile } from "node:fs/promises";
import { fromUrl } from "geotiff";
import { BAIDOA, type BoundingBox, MOGADISHU, sizeMetres } from "../src/geo.ts";

const AGENT = { "User-Agent": "aid-airlift-map-pipeline/0.1" };
const CELL = 30;

type Scene = Readonly<{ date: string; id: string; satellite: string }>;
type Area = Readonly<{
  id: string;
  bbox: BoundingBox;
  /** Name of the one-degree elevation tile that covers the box. */
  tile: string;
  roads: string;
  scenes: readonly Scene[];
}>;

const landsat = (date: string, satellite: 4 | 5, path: string, tier = "T1"): Scene => ({
  date,
  satellite: `Landsat ${satellite}`,
  id: `LT0${satellite}_L2SP_${path}_${date.replaceAll("-", "")}_02_${tier}`,
});

/** Clear Landsat Thematic Mapper scenes from the period. */
const AREAS: readonly Area[] = [
  {
    id: "baidoa",
    bbox: BAIDOA,
    tile: "N03_00_E043_00",
    roads: "primary|secondary|tertiary|unclassified|track",
    scenes: [
      landsat("1992-01-26", 5, "164058"),
      landsat("1992-12-19", 4, "164058"),
      landsat("1993-01-20", 4, "164058"),
    ],
  },
  {
    id: "mogadishu",
    bbox: MOGADISHU,
    tile: "N02_00_E045_00",
    roads: "primary|secondary|tertiary",
    scenes: [
      landsat("1993-02-06", 5, "163059"),
      landsat("1993-08-17", 5, "163059"),
      landsat("1993-10-20", 5, "163059"),
      landsat("1994-01-24", 5, "163059"),
    ],
  },
];

const get = async (url: string, init: RequestInit = {}): Promise<Response> => {
  const response = await fetch(url, { ...init, headers: { ...AGENT, ...init.headers } });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return response;
};

const build = async ({ id, bbox, tile, roads, scenes }: Area): Promise<void> => {
  const out = new URL(`../public/geo/${id}/`, import.meta.url);
  await mkdir(out, { recursive: true });
  const [west, south, east, north] = bbox;
  const extent = sizeMetres(bbox);
  const width = Math.round(extent.width / CELL);
  const height = Math.round(extent.height / CELL);

  const name = `Copernicus_DSM_COG_10_${tile}_DEM`;
  const tiff = await fromUrl(`https://copernicus-dem-30m.s3.amazonaws.com/${name}/${name}.tif`);
  const image = await tiff.getImage();
  const [originX = 0, originY = 0] = image.getOrigin();
  const [stepX = 0, stepY = 0] = image.getResolution();
  const window = [
    Math.round((west - originX) / stepX),
    Math.round((north - originY) / stepY),
    Math.round((east - originX) / stepX),
    Math.round((south - originY) / stepY),
  ];
  const raster = await image.readRasters({ window, width, height, interleave: true });
  const heights = Float32Array.from(raster as unknown as ArrayLike<number>);
  await writeFile(new URL("terrain.bin", out), new Uint8Array(heights.buffer));
  const elevation = heights.reduce(
    (acc, h) => ({ min: Math.min(acc.min, h), max: Math.max(acc.max, h) }),
    { min: Number.POSITIVE_INFINITY, max: Number.NEGATIVE_INFINITY },
  );

  for (const scene of scenes) {
    // The same stretch for every date, so differences between scenes are real.
    const query = new URLSearchParams([
      ["collection", "landsat-c2-l2"],
      ["item", scene.id],
      ["assets", "red"],
      ["assets", "green"],
      ["assets", "blue"],
      ["rescale", "7300,20000"],
      ["color_formula", "gamma RGB 1.4"],
      ["nodata", "0"],
    ]);
    const url = `https://planetarycomputer.microsoft.com/api/data/v1/item/bbox/${bbox.join(",")}/${width}x${height}.png?${query}`;
    const bytes = new Uint8Array(await (await get(url)).arrayBuffer());
    await writeFile(new URL(`landsat-${scene.date}.png`, out), bytes);
  }

  const box = `${south},${west},${north},${east}`;
  const data = `[out:json][timeout:90];(way["highway"~"^(${roads})$"](${box});way["aeroway"~"^(runway|taxiway|apron)$"](${box});node["place"~"^(city|village)$"](${box}););out geom;`;
  const response = await get("https://overpass-api.de/api/interpreter", {
    method: "POST",
    body: new URLSearchParams({ data }),
  });
  type Element = {
    type: "way" | "node";
    id: number;
    lat: number;
    lon: number;
    tags: Record<string, string>;
    geometry: { lat: number; lon: number }[];
  };
  const { elements, osm3s } = (await response.json()) as {
    elements: Element[];
    osm3s: { timestamp_osm_base: string };
  };
  const ways = elements
    .filter((e) => e.type === "way")
    .map(({ id, tags, geometry }) => ({
      id,
      kind: tags.aeroway ?? "road",
      source: tags.source,
      points: geometry.map(({ lon, lat }) => [lon, lat]),
    }));
  const towns = elements
    .filter((e) => e.type === "node")
    .map(({ id, tags, lat, lon }) => ({ id, name: tags.name, place: tags.place, lat, lon }));
  await writeFile(
    new URL("osm.json", out),
    `${JSON.stringify({ retrieved: osm3s.timestamp_osm_base, ways, towns })}\n`,
  );
  await writeFile(
    new URL("meta.json", out),
    `${JSON.stringify({ bbox, width, height, elevation, scenes }, null, 2)}\n`,
  );
  console.log({ id, width, height, ...elevation });
};

const wanted = process.argv.slice(2);
for (const area of AREAS) {
  if (wanted.length === 0 || wanted.includes(area.id)) await build(area);
}

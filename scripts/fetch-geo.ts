/** Rebuilds public/geo from public datasets. Run: npm run geo */
import { writeFile } from "node:fs/promises";
import { fromUrl } from "geotiff";
import { BAIDOA, sizeMetres } from "../src/geo.ts";

const AGENT = { "User-Agent": "aid-airlift-map-pipeline/0.1" };
const OUT = new URL("../public/geo/", import.meta.url);
const [west, south, east, north] = BAIDOA;
const CELL = 30;
const extent = sizeMetres(BAIDOA);
const width = Math.round(extent.width / CELL);
const height = Math.round(extent.height / CELL);

/** Clear Landsat Thematic Mapper scenes before and during the operation. */
const SCENES = [
  { date: "1992-01-26", id: "LT05_L2SP_164058_19920126_02_T1", satellite: "Landsat 5" },
  { date: "1992-12-19", id: "LT04_L2SP_164058_19921219_02_T1", satellite: "Landsat 4" },
  { date: "1993-01-20", id: "LT04_L2SP_164058_19930120_02_T1", satellite: "Landsat 4" },
] as const;

const get = async (url: string, init: RequestInit = {}): Promise<Response> => {
  const response = await fetch(url, { ...init, headers: { ...AGENT, ...init.headers } });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return response;
};

const terrain = async (): Promise<{ min: number; max: number }> => {
  const tile = "Copernicus_DSM_COG_10_N03_00_E043_00_DEM";
  const tiff = await fromUrl(`https://copernicus-dem-30m.s3.amazonaws.com/${tile}/${tile}.tif`);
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
  await writeFile(new URL("terrain.bin", OUT), new Uint8Array(heights.buffer));
  return heights.reduce((acc, h) => ({ min: Math.min(acc.min, h), max: Math.max(acc.max, h) }), {
    min: Number.POSITIVE_INFINITY,
    max: Number.NEGATIVE_INFINITY,
  });
};

const imagery = async (): Promise<void> => {
  for (const scene of SCENES) {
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
    const url = `https://planetarycomputer.microsoft.com/api/data/v1/item/bbox/${BAIDOA.join(",")}/${width}x${height}.png?${query}`;
    const bytes = new Uint8Array(await (await get(url)).arrayBuffer());
    await writeFile(new URL(`landsat-${scene.date}.png`, OUT), bytes);
  }
};

const openStreetMap = async (): Promise<void> => {
  const box = `${south},${west},${north},${east}`;
  const data = `[out:json][timeout:90];(way["highway"~"^(primary|secondary|tertiary|unclassified|track)$"](${box});way["aeroway"~"^(runway|taxiway|apron)$"](${box});node["place"~"^(city|village)$"](${box}););out geom;`;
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
    new URL("osm.json", OUT),
    `${JSON.stringify({ retrieved: osm3s.timestamp_osm_base, ways, towns })}\n`,
  );
};

const range = await terrain();
await imagery();
await openStreetMap();
await writeFile(
  new URL("meta.json", OUT),
  `${JSON.stringify({ bbox: BAIDOA, width, height, elevation: range, scenes: SCENES }, null, 2)}\n`,
);
console.log({ width, height, ...range });

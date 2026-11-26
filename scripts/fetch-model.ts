/**
 * Rebuilds public/models from the FlightGear aircraft library, pinned to one
 * revision. Needs ImageMagick (`convert`). Run: npm run model
 */
import { execFile } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const REVISION = 21802;
const LIBRARY = `https://svn.code.sf.net/p/flightgear/fgaddon/!svn/bc/${REVISION}/trunk/Aircraft`;
const folder = (name: string) => new URL(`../public/models/${name}/`, import.meta.url);
const OUT = folder("c130");

const C130_FILES = [
  ["Models/c130.ac", "c130.ac"],
  ["Models/texture.png", "texture-original.png"],
  ["Models/Propellers/propeller.ac", "propeller.ac"],
  ["Models/Propellers/propeller.png", "propeller.png"],
  ["COPYING", "COPYING"],
  ["Read-Me.txt", "Read-Me.txt"],
] as const;

/** The Black Hawk's paint carries no national markings, so it is used as it is. */
const UH60_FILES = [
  ["Models/uh60.ac", "uh60.ac"],
  ["Models/texture.png", "texture.png"],
  ["Models/Externals/MainRotor/mainrotor.ac", "mainrotor.ac"],
  ["Models/Externals/MainRotor/blade.ac", "mainblade.ac"],
  ["Models/Externals/MainRotor/mainrotor.png", "mainrotor.png"],
  ["Models/Externals/TailRotor/tailrotor.ac", "tailrotor.ac"],
  ["Models/Externals/TailRotor/blade.ac", "tailblade.ac"],
  ["Models/Externals/TailRotor/tailrotor.png", "tailrotor.png"],
  ["COPYING", "COPYING"],
  ["Read-Me.txt", "Read-Me.txt"],
] as const;

/**
 * French roundels and registration codes in the original paint. Each is covered
 * with a clean piece of the same texture: [x, y, width, height, fromX, fromY].
 */
const MARKINGS: readonly (readonly number[])[] = [
  [1386, 70, 100, 100, 1296, 72],
  [554, 404, 100, 100, 650, 404],
  [272, 758, 100, 100, 395, 758],
  [1244, 754, 100, 100, 1328, 754],
  [1160, 108, 114, 36, 1160, 150],
  [776, 452, 114, 36, 776, 492],
  [1132, 784, 114, 36, 1132, 825],
  [365, 1047, 114, 36, 259, 1047],
  [996, 1246, 62, 42, 996, 1300],
  [1268, 1246, 62, 42, 1268, 1300],
];

const download = async (
  aircraft: string,
  files: readonly (readonly [string, string])[],
  out: URL,
) => {
  await mkdir(out, { recursive: true });
  for (const [from, to] of files) {
    const response = await fetch(`${LIBRARY}/${aircraft}/${from}`, {
      headers: { "User-Agent": "aid-airlift-model-pipeline/0.1" },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${aircraft}/${from}`);
    await writeFile(new URL(to, out), new Uint8Array(await response.arrayBuffer()));
  }
};

await download("C130", C130_FILES, OUT);
await download("UH-60", UH60_FILES, folder("uh60"));

const original = fileURLToPath(new URL("texture-original.png", OUT));
const patches = MARKINGS.flatMap(([x, y, w = 0, h = 0, fromX, fromY]) => [
  // A patch with soft edges, copied from the untouched original.
  "(",
  "(",
  original,
  "-crop",
  `${w}x${h}+${fromX}+${fromY}`,
  "+repage",
  ")",
  "(",
  "-size",
  `${w}x${h}`,
  "xc:black",
  "-fill",
  "white",
  "-draw",
  `roundrectangle 5,5 ${w - 6},${h - 6} 8,8`,
  "-blur",
  "0x2",
  ")",
  "-alpha",
  "off",
  "-compose",
  "CopyOpacity",
  "-composite",
  ")",
  "-geometry",
  `+${x}+${y}`,
  "-compose",
  "over",
  "-composite",
]);
await promisify(execFile)("convert", [
  original,
  ...patches,
  "-strip",
  fileURLToPath(new URL("texture.png", OUT)),
]);
console.log(`C-130 and UH-60 models from FGAddon revision ${REVISION}`);

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { type AcObject, parseAc3d, triangles } from "../src/ac3d.ts";
import { MOTIONS } from "../src/motions.ts";

const SQUARE = `AC3Db
MATERIAL "white" rgb 1 1 1 amb 1 1 1 emis 0 0 0 spec 0 0 0 shi 0 trans 0.5
OBJECT world
kids 1
OBJECT poly
name "square"
data 6
ab
cd
loc 1 2 3
texture "skin.png"
crease 30
numvert 4
0 0 0
1 0 0
1 1 0
0 1 0
numsurf 2
SURF 0x10
mat 0
refs 4
0 0 0
1 1 0
2 1 1
3 0 1
SURF 0x12
mat 0
refs 2
0 0 0
1 0 0
kids 0
`;

describe("AC3D reader", () => {
  const model = parseAc3d(SQUARE);
  const [square] = model.root.children;

  it("reads objects, materials and free text", () => {
    expect(model.materials).toEqual([{ name: "white", transparency: 0.5 }]);
    expect(square).toMatchObject({ name: "square", location: [1, 2, 3], texture: "skin.png" });
  });

  it("splits polygons into triangles and ignores lines", () => {
    if (square === undefined) throw new Error("no object");
    const { positions, uvs } = triangles(square, 0);
    expect(positions).toHaveLength(2 * 3 * 3);
    expect(uvs).toHaveLength(2 * 3 * 2);
  });

  it.each([
    ["not a model", "Not an AC3D file"],
    ["AC3Db\n", "Unexpected end"],
    ["AC3Db\nOBJECT poly\nrot 1 0 0 0 1 0 0 0 1", "not supported"],
    ["AC3Db\nOBJECT world\nkids 1\nnonsense", "Expected OBJECT"],
    ["AC3Db\nOBJECT poly\nnumsurf 1\nSURF 0x0\nnonsense", "Expected refs"],
  ])("rejects %j", (source, message) => {
    expect(() => parseAc3d(source)).toThrow(message);
  });
});

describe("the C-130 model", () => {
  const read = (name: string) =>
    parseAc3d(readFileSync(`public/models/c130/${name}.ac`, "latin1")).root.children;
  const parts = read("c130");
  const count = (list: readonly AcObject[]) =>
    list.reduce((n, o) => n + o.surfaces.reduce((m, s) => m + s.corners.length - 2, 0), 0);

  it("has tens of thousands of triangles", () => {
    expect(count(parts)).toBeGreaterThan(30_000);
  });

  it("contains every part the animation moves", () => {
    const names = parts.map((p) => p.name);
    for (const motion of MOTIONS) {
      expect(names).toEqual(expect.arrayContaining([...motion.parts]));
    }
  });

  it("is full size: about 40 m across and 30 m long", () => {
    const extent = (axis: 0 | 2) => {
      const values = parts.flatMap((p) => p.vertices.map((v) => v[axis] + p.location[axis]));
      return Math.max(...values) - Math.min(...values);
    };
    expect(extent(2)).toBeCloseTo(40.4, 0);
    expect(extent(0)).toBeCloseTo(29.8, -1);
  });

  it("has a propeller with blades and a spinning disc", () => {
    expect(read("propeller").map((p) => p.name)).toEqual(
      expect.arrayContaining(["bol", "pal1", "propdisc"]),
    );
  });
});

describe("the Black Hawk model", () => {
  const read = (name: string) => parseAc3d(readFileSync(`public/models/uh60/${name}.ac`, "latin1"));

  it("reads every file, with a detailed airframe about 15 m long", () => {
    for (const name of ["mainrotor", "mainblade", "tailrotor", "tailblade"]) read(name);
    const parts = read("uh60").root.children;
    const count = parts.reduce(
      (n, o) => n + o.surfaces.reduce((m, s) => m + Math.max(s.corners.length - 2, 0), 0),
      0,
    );
    expect(count).toBeGreaterThan(30_000);
    const fuselage = parts.find((p) => p.name === "fuselage");
    const along = fuselage?.vertices.map((v) => v[0]) ?? [];
    expect(Math.max(...along) - Math.min(...along)).toBeCloseTo(15.3, 0);
  });
});

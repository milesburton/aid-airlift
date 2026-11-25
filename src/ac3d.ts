/** A reader for the AC3D text format used by FlightGear models. */
export type Vector = readonly [number, number, number];
export type Corner = Readonly<{ vertex: number; u: number; v: number }>;
export type Surface = Readonly<{ polygon: boolean; material: number; corners: readonly Corner[] }>;
export type Material = Readonly<{ name: string; transparency: number }>;
export type AcObject = Readonly<{
  name: string;
  location: Vector;
  /** Edges sharper than this many degrees stay sharp when shading. */
  crease: number;
  texture: string | undefined;
  vertices: readonly Vector[];
  surfaces: readonly Surface[];
  children: readonly AcObject[];
}>;
export type Model = Readonly<{ materials: readonly Material[]; root: AcObject }>;

const words = (line: string): readonly string[] => line.trim().split(/\s+/);
const unquote = (text: string): string => text.replace(/^"|"$/g, "");

export const parseAc3d = (source: string): Model => {
  const lines = source.split(/\r?\n/);
  if (!lines[0]?.startsWith("AC3D")) throw new Error("Not an AC3D file");
  // A cursor over the lines: local to one parse.
  let at = 1;
  const next = (): readonly string[] => {
    const line = lines[at++];
    if (line === undefined) throw new Error("Unexpected end of AC3D file");
    return words(line);
  };
  const triple = (values: readonly string[]): Vector => [
    Number(values[0]),
    Number(values[1]),
    Number(values[2]),
  ];

  const surface = (): Surface => {
    const flags = Number(next()[1]);
    let material = 0;
    let entry = next();
    if (entry[0] === "mat") {
      material = Number(entry[1]);
      entry = next();
    }
    if (entry[0] !== "refs") throw new Error(`Expected refs on line ${at}`);
    const corners = Array.from({ length: Number(entry[1]) }, () => {
      const [vertex, u, v] = next().map(Number);
      return { vertex: vertex ?? 0, u: u ?? 0, v: v ?? 0 };
    });
    // The low four bits give the type: 0 is a polygon, others are lines.
    return { polygon: (flags & 0xf) === 0, material, corners };
  };

  const object = (): AcObject => {
    let name = "";
    let location: Vector = [0, 0, 0];
    let crease = 45;
    let texture: string | undefined;
    let vertices: readonly Vector[] = [];
    let surfaces: readonly Surface[] = [];
    for (;;) {
      const [key, ...rest] = next();
      if (key === "name") name = unquote(rest.join(" "));
      else if (key === "loc") location = triple(rest);
      else if (key === "crease") crease = Number(rest[0]);
      else if (key === "texture") texture = unquote(rest.join(" "));
      else if (key === "rot") throw new Error(`Rotated objects are not supported (${name})`);
      else if (key === "data") {
        // Free text of a given length, over one or more lines.
        let remaining = Number(rest[0]);
        while (remaining > 0) remaining -= (lines[at++]?.length ?? remaining) + 1;
      } else if (key === "numvert") {
        vertices = Array.from({ length: Number(rest[0]) }, () => triple(next()));
      } else if (key === "numsurf") {
        surfaces = Array.from({ length: Number(rest[0]) }, surface);
      } else if (key === "kids") {
        const children = Array.from({ length: Number(rest[0]) }, () => {
          const [start] = next();
          if (start !== "OBJECT") throw new Error(`Expected OBJECT on line ${at}`);
          return object();
        });
        return { name, location, crease, texture, vertices, surfaces, children };
      }
    }
  };

  const materials: Material[] = [];
  for (;;) {
    const entry = next();
    if (entry[0] === "MATERIAL") {
      materials.push({
        name: unquote(entry[1] ?? ""),
        transparency: Number(entry[entry.indexOf("trans") + 1]),
      });
    } else if (entry[0] === "OBJECT") {
      return { materials, root: object() };
    }
  }
};

/** Splits polygons into triangles as flat position and texture arrays. */
export const triangles = (object: AcObject, material: number) => {
  const corners = object.surfaces
    .filter((s) => s.polygon && s.material === material)
    .flatMap((s) =>
      s.corners.slice(2).flatMap((corner, i) => {
        const first = s.corners[0];
        const second = s.corners[i + 1];
        return first === undefined || second === undefined ? [] : [first, second, corner];
      }),
    );
  return {
    positions: corners.flatMap((c) => object.vertices[c.vertex] ?? [0, 0, 0]),
    uvs: corners.flatMap((c) => [c.u, c.v]),
  };
};

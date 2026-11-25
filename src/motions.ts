/**
 * Moving parts, taken from the model's FlightGear animation file (c130.xml) and
 * converted to the model's own axes: x towards the tail, y up, z to the left.
 */
export type Motion = Readonly<{
  when: "gearUp" | "rampOpen";
  parts: readonly string[];
  turn?: Readonly<{
    centre: readonly [number, number, number];
    axis: readonly [number, number, number];
    degrees: number;
  }>;
  shift?: readonly [number, number, number];
}>;

export const MOTIONS: readonly Motion[] = [
  {
    when: "gearUp",
    parts: ["roueAG", "roueAD", "tempAB", "tempAH", "articule01", "articule02", "rotationH"],
    turn: { centre: [-11.103, -4.063, 0], axis: [0, 0, -1], degrees: 80 },
  },
  { when: "gearUp", parts: ["roue1G", "roue2G", "tempG"], shift: [0, 1, 0] },
  { when: "gearUp", parts: ["roue1D", "roue2D", "tempD"], shift: [0, 1, 0] },
  {
    when: "gearUp",
    parts: ["porteroueG1"],
    turn: { centre: [-1.594, -4.568, 2.461], axis: [1, 0, 0], degrees: 51.2 },
  },
  {
    when: "gearUp",
    parts: ["porteroueD1"],
    turn: { centre: [-1.594, -4.568, -2.461], axis: [-1, 0, 0], degrees: 51.2 },
  },
  {
    when: "gearUp",
    parts: ["porteroueG2"],
    turn: { centre: [-1.594, -5.186, 1.686], axis: [-1, 0, 0], degrees: 90 },
  },
  {
    when: "gearUp",
    parts: ["porteroueD2"],
    turn: { centre: [-1.594, -5.186, -1.686], axis: [1, 0, 0], degrees: 90 },
  },
  { when: "gearUp", parts: ["porteA2"], shift: [-1.195, 0.158, 0] },
  {
    when: "rampOpen",
    parts: ["baieB"],
    turn: { centre: [2.469, -5.233, 0], axis: [0, 0, -1], degrees: 31.12 },
  },
  {
    when: "rampOpen",
    parts: ["baieH"],
    turn: { centre: [9.007, -2.134, 0], axis: [0, 0, -1], degrees: 22.52 },
  },
];

/** Propeller hubs, in model axes. */
export const ENGINES: readonly (readonly [number, number, number])[] = [
  [-5.348, -1.429, 9.821],
  [-5.348, -1.429, 4.926],
  [-5.348, -1.429, -4.926],
  [-5.348, -1.429, -9.821],
];

/** Height of the model's origin above the ground when standing on its wheels. */
export const WHEEL_DEPTH = 5.96;

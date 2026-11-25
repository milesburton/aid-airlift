import { along, lengthOf, type Route } from "./distribution.ts";
import type { Ground } from "./flightpath.ts";

type Common = Readonly<{ event: string; startSeconds: number; gunmenShown: number }>;
export type Ambush = Common &
  Readonly<{
    kind: "ambush";
    trucks: number;
    taken: number;
    /** How far from town the convoy is first shown. */
    approachMetres: number;
    ambushMetres: number;
    spacingMetres: number;
    speedKmh: number;
    haltMinutes: number;
  }>;
export type Disturbance = Common &
  Readonly<{
    kind: "presence" | "fighting" | "raid";
    at: string;
    radiusMetres: number;
    groups: number;
    minutes: number;
  }>;
export type Incident = Ambush | Disturbance;

/** Where an incident is set: the road for an ambush, or a centre for others. */
export type Setting = Readonly<{ road: Route; town: Ground; airstrip: Ground }>;

export type Scene = Readonly<{
  /** An area, used because the exact site is not recorded. */
  area: Readonly<{ centre: Ground; radius: number }>;
  gunmen: readonly Ground[];
  trucks: readonly Ground[];
  takenTrucks: readonly Ground[];
  /** Pairs of points exchanging fire. */
  shots: readonly (readonly [Ground, Ground])[];
  /** Convoy trucks that have been taken, and that have reached town. */
  taken: number;
  arrived: number;
}>;

/** The golden angle spreads symbols evenly without randomness. */
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

const scatter = (centre: Ground, radius: number, count: number, turn: number) =>
  Array.from({ length: count }, (_, i): Ground => {
    const distance = radius * Math.sqrt((i + 0.5) / count);
    const angle = i * GOLDEN + turn * (i % 2 === 0 ? 1 : -1);
    return {
      x: centre.x + distance * Math.cos(angle),
      z: centre.z + distance * Math.sin(angle),
    };
  });

/** The final stretch of a route. */
export const lastMetres = (route: Route, metres: number): Route => {
  const skip = Math.max(lengthOf(route) - metres, 0);
  const rest = route.filter((_, i) => lengthOf(route.slice(0, i + 1)) > skip);
  return skip === 0 ? route : [along(route, skip), ...rest];
};

/** Distances along the road (towards town) at which the ambush plays out. */
const ambushTimes = (rule: Ambush, road: Route) => {
  const speed = rule.speedKmh / 3.6;
  const length = lengthOf(road);
  const stop = Math.max(length - rule.ambushMetres, 0);
  const halted = stop / speed;
  const released = halted + rule.haltMinutes * 60;
  // The last truck still in the convoy has the furthest to go.
  const lastKept = (rule.trucks - rule.taken - 1) * rule.spacingMetres;
  const ends = released + (length - stop + lastKept) / speed;
  return { speed, length, stop, halted, released, ends };
};

export const secondsOf = (incident: Incident, setting: Setting): number =>
  incident.kind === "ambush"
    ? ambushTimes(incident, lastMetres(setting.road, incident.approachMetres)).ends
    : incident.minutes * 60;

const ambushScene = (rule: Ambush, whole: Route, time: number): Scene => {
  const road = lastMetres(whole, rule.approachMetres);
  const { speed, length, stop, halted, released } = ambushTimes(rule, road);
  const since = Math.max(time - released, 0);
  const head = Math.min(Math.max(time, 0), halted) * speed;
  const kept = rule.trucks - rule.taken;
  const positions = Array.from({ length: rule.trucks }, (_, i) => {
    const start = head - i * rule.spacingMetres;
    // The rear trucks are taken back down the road; the rest drive on.
    return { taken: i >= kept, at: start + (i >= kept ? -1 : 1) * since * speed };
  });
  const isTaken = (p: { taken: boolean }) => p.taken && time >= halted;
  const onRoad = positions.filter((p) => p.at >= 0 && p.at < length);
  // The gunmen strike where the trucks they take are, and leave with them.
  const rear = stop - kept * rule.spacingMetres;
  const leaving = rear - since * speed;
  return {
    area: {
      centre: along(road, stop - (rule.trucks * rule.spacingMetres) / 2),
      radius: (rule.trucks * rule.spacingMetres) / 2 + 200,
    },
    gunmen:
      time < halted || leaving <= 0
        ? []
        : scatter(along(road, leaving), 220, rule.gunmenShown, time / 60),
    trucks: onRoad.filter((p) => !isTaken(p)).map((p) => along(road, p.at)),
    takenTrucks: onRoad.filter(isTaken).map((p) => along(road, p.at)),
    shots: [],
    taken: time >= released ? rule.taken : 0,
    arrived: positions.filter((p) => !p.taken && p.at >= length).length,
  };
};

const disturbanceScene = (rule: Disturbance, setting: Setting, time: number): Scene => {
  const centre = rule.at === "airstrip" ? setting.airstrip : setting.town;
  const perGroup = Math.floor(rule.gunmenShown / rule.groups);
  const shown = time >= 0;
  const groups = Array.from({ length: rule.groups }, (_, g) => {
    const angle = (g / rule.groups) * 2 * Math.PI;
    const offset = rule.groups === 1 ? 0 : rule.radiusMetres * 0.55;
    const middle = {
      x: centre.x + offset * Math.cos(angle),
      z: centre.z + offset * Math.sin(angle),
    };
    return scatter(middle, rule.radiusMetres * 0.35, perGroup, time / 90);
  });
  // Every few seconds a different pair across the first two groups.
  const beat = Math.floor(time / 20);
  const [first = [], second = []] = groups;
  const shots =
    rule.kind === "fighting" && shown
      ? [0, 1, 2].flatMap((n) => {
          const a = first[(beat + n * 3) % Math.max(first.length, 1)];
          const b = second[(beat * 2 + n) % Math.max(second.length, 1)];
          return a && b ? [[a, b] as const] : [];
        })
      : [];
  return {
    area: { centre, radius: rule.radiusMetres },
    gunmen: shown ? groups.flat() : [],
    trucks: [],
    takenTrucks: [],
    shots,
    taken: 0,
    arrived: 0,
  };
};

/** The reconstructed scene a number of seconds after an incident begins. */
export const sceneAt = (incident: Incident, setting: Setting, time: number): Scene =>
  incident.kind === "ambush"
    ? ambushScene(incident, setting.road, time)
    : disturbanceScene(incident, setting, time);

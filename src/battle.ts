import { along, lengthOf, type Route } from "./distribution.ts";
import type { Citation } from "./facts.ts";
import type { Ground } from "./flightpath.ts";

/** Playback units that each key moment stays on screen. */
export const MOMENT_UNITS = 100;
/** How fast circling helicopters go round, in radians per playback unit. */
const ORBIT_RATE = 0.05;

export type Moment = Readonly<{
  id: string;
  event: string;
  /** Minutes after midnight at the start of 3 October 1993. */
  time: number;
  focus: string | null;
  view: Readonly<{ at: readonly string[]; span: number }>;
  title: string;
  reported: string;
  assumed: string;
  citations: readonly Citation[];
}>;
type Key = Readonly<{ time: number; at: string; agl: number; orbit: number }>;
export type Battle = Readonly<{
  ends: Readonly<Record<string, number>>;
  moments: readonly Moment[];
  waypoints: Readonly<Record<string, readonly string[]>>;
  helicopters: readonly Readonly<{
    id: string;
    name: string;
    downAt: number | null;
    keys: readonly Key[];
  }>[];
  convoys: readonly Readonly<{
    id: string;
    vehicles: number;
    spacingMetres: number;
    legs: readonly Readonly<{ depart: number; arrive: number; route: readonly string[] }>[];
  }>[];
  areas: readonly Readonly<{
    kind: string;
    at: readonly string[];
    points: readonly Readonly<{ time: number; radius: number }>[];
  }>[];
}>;

export type Setting = Readonly<{
  places: Readonly<Record<string, Ground>>;
  /** The way by road from one place to another. */
  route: (from: string, to: string) => Route;
}>;

export type Helicopter = Ground &
  Readonly<{ id: string; name: string; agl: number; heading: number; downed: boolean }>;
export type BattleScene = Readonly<{
  moment: Moment;
  index: number;
  count: number;
  /** Minutes after midnight at the start of 3 October 1993. */
  time: number;
  helicopters: readonly Helicopter[];
  vehicles: readonly Ground[];
  areas: readonly Readonly<{ kind: string; centre: Ground; radius: number }>[];
}>;

export const momentsOf = (battle: Battle, event: string): readonly Moment[] =>
  battle.moments.filter((m) => m.event === event);

/** The time of day shown at a playback position within one entry. */
export const timeAt = (battle: Battle, event: string, units: number): number => {
  const moments = momentsOf(battle, event);
  const index = Math.min(Math.max(Math.floor(units / MOMENT_UNITS), 0), moments.length - 1);
  const from = moments[index]?.time ?? 0;
  const to = moments[index + 1]?.time ?? battle.ends[event] ?? from;
  const part = Math.min(Math.max(units / MOMENT_UNITS - index, 0), 1);
  return from + (to - from) * part;
};

/** The pair of entries around a time, and how far between them it is. */
const between = <T extends Readonly<{ time: number }>>(list: readonly T[], time: number) => {
  const after = list.findIndex((item) => item.time > time);
  const to = list[after === -1 ? list.length - 1 : after];
  const from = list[after === -1 ? list.length - 1 : Math.max(after - 1, 0)];
  if (!from || !to) throw new Error("Nothing to interpolate");
  const part = to.time === from.time ? 0 : (time - from.time) / (to.time - from.time);
  return { from, to, part: Math.min(Math.max(part, 0), 1) };
};

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

const middle = (names: readonly string[], setting: Setting): Ground => {
  const points = names.map((name) => {
    const point = setting.places[name];
    if (!point) throw new Error(`Unknown place ${name}`);
    return point;
  });
  return {
    x: points.reduce((total, p) => total + p.x / points.length, 0),
    z: points.reduce((total, p) => total + p.z / points.length, 0),
  };
};

const flown = (
  helicopter: Battle["helicopters"][number],
  setting: Setting,
  time: number,
  units: number,
) => {
  const { keys, downAt, id } = helicopter;
  const first = keys[0];
  const last = keys.at(-1);
  const downed = downAt !== null && time >= downAt;
  if (!first || !last || time < first.time || (time > last.time && !downed)) return undefined;
  const { from, to, part } = between(keys, time);
  const a = middle([from.at], setting);
  const b = middle([to.at], setting);
  const radius = downed ? 0 : mix(from.orbit, to.orbit, part);
  // Each helicopter starts at a different point of its circle.
  const angle = units * ORBIT_RATE + id.length + id.charCodeAt(id.length - 1);
  return {
    x: mix(a.x, b.x, part) + radius * Math.cos(angle),
    z: mix(a.z, b.z, part) + radius * Math.sin(angle),
    agl: downed ? 0 : mix(from.agl, to.agl, part),
    downed,
  };
};

const vehiclesOf = (
  convoy: Battle["convoys"][number],
  setting: Setting,
  time: number,
): readonly Ground[] => {
  const leg = convoy.legs.findLast((l) => l.depart <= time);
  const final = convoy.legs.at(-1);
  // Gone from view half an hour after finishing.
  if (!leg || !final || time > final.arrive + 30) return [];
  const [from = "", to = ""] = leg.route;
  const route = setting.route(from, to);
  const done = Math.min((time - leg.depart) / (leg.arrive - leg.depart), 1);
  const head = done * lengthOf(route);
  return Array.from({ length: convoy.vehicles }, (_, i) => head - i * convoy.spacingMetres)
    .filter((distance) => distance >= 0)
    .map((distance) => along(route, distance));
};

/** Everything on the map at a playback position within a battle entry. */
export const battleAt = (
  battle: Battle,
  event: string,
  units: number,
  setting: Setting,
): BattleScene => {
  const moments = momentsOf(battle, event);
  const index = Math.min(Math.max(Math.floor(units / MOMENT_UNITS), 0), moments.length - 1);
  const moment = moments[index];
  if (!moment) throw new Error(`No battle moments for ${event}`);
  const time = timeAt(battle, event, units);
  const helicopters = battle.helicopters.flatMap((h): Helicopter[] => {
    const now = flown(h, setting, time, units);
    if (!now) return [];
    // The nose points the way it is about to move.
    const next = flown(h, setting, timeAt(battle, event, units + 1), units + 1) ?? now;
    const heading = Math.atan2(next.z - now.z, next.x - now.x);
    return [{ ...now, id: h.id, name: h.name, heading }];
  });
  return {
    moment,
    index,
    count: moments.length,
    time,
    helicopters,
    vehicles: battle.convoys.flatMap((c) => vehiclesOf(c, setting, time)),
    areas: battle.areas.flatMap((area) => {
      const first = area.points[0]?.time ?? 0;
      const last = area.points.at(-1)?.time ?? 0;
      if (time < first || time > last) return [];
      const { from, to, part } = between(area.points, time);
      return [
        {
          kind: area.kind,
          centre: middle(area.at, setting),
          radius: mix(from.radius, to.radius, part),
        },
      ];
    }),
  };
};

export const formatBattleTime = (minutes: number): string => {
  const day = minutes >= 1440 ? "4 October" : "3 October";
  const clock = [Math.floor(minutes / 60) % 24, Math.floor(minutes) % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
  return `${day}, ${clock}`;
};

/**
 * Whether a marked place may be labelled yet: a crash site waits until its
 * helicopter has come down.
 */
export const placeKnown = (battle: Battle, helicopter: string | undefined, time: number): boolean =>
  helicopter === undefined ||
  (battle.helicopters.find((h) => h.id === helicopter)?.downAt ?? Number.POSITIVE_INFINITY) <= time;

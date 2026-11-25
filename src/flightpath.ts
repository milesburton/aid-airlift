/** A position on the ground (x east, z south, metres) and a height above it. */
export type Point = Readonly<{ x: number; z: number; agl: number }>;
export type Ground = Readonly<{ x: number; z: number }>;
export type Phase =
  | "approach"
  | "landing"
  | "taxiing in"
  | "unloading"
  | "taxiing out"
  | "taking off"
  | "departing";

export type Leg = Readonly<{
  phase: Phase;
  from: Point;
  to: Point;
  /** Radians; direction of the nose, as atan2(south, east). */
  headingFrom: number;
  headingTo: number;
  speedFrom: number;
  speedTo: number;
  seconds: number;
}>;

export type Pose = Point &
  Readonly<{
    phase: Phase;
    heading: number;
    /** Radians, positive nose up. */
    pitch: number;
    gearDown: boolean;
    rampOpen: boolean;
  }>;

/** Values listed in data/reconstruction.json under "assumptions". */
export const PROFILE = {
  approachFrom: 5000,
  glideSlope: (3 * Math.PI) / 180,
  touchdown: 150,
  landingEnd: 1400,
  takeoffRoll: 1400,
  climbTo: 7000,
  climbHeight: 500,
  approachSpeed: 67,
  touchdownSpeed: 62,
  taxiSpeed: 8,
  liftOffSpeed: 65,
  climbSpeed: 90,
  turnSeconds: 20,
  unloadSeconds: 20 * 60,
  gearUpAbove: 60,
} as const;

const heading = (a: Ground, b: Ground) => Math.atan2(b.z - a.z, b.x - a.x);
const distance = (a: Ground, b: Ground) => Math.hypot(b.x - a.x, b.z - a.z);
const ground = ({ x, z }: Ground): Point => ({ x, z, agl: 0 });

const move = (phase: Phase, from: Point, to: Point, speedFrom: number, speedTo: number): Leg => ({
  phase,
  from,
  to,
  headingFrom: heading(from, to),
  headingTo: heading(from, to),
  speedFrom,
  speedTo,
  seconds: (2 * distance(from, to)) / (speedFrom + speedTo),
});

const pause = (phase: Phase, at: Point, from: number, to: number, seconds: number): Leg => ({
  phase,
  from: at,
  to: at,
  headingFrom: from,
  headingTo: to,
  speedFrom: 0,
  speedTo: 0,
  seconds,
});

/** Signed smallest turn from one heading to another. */
export const turnBetween = (a: number, b: number): number =>
  Math.atan2(Math.sin(b - a), Math.cos(b - a));

/** Inserts a turn on the spot wherever consecutive legs point different ways. */
const withTurns = (legs: readonly Leg[]): readonly Leg[] =>
  legs.flatMap((leg, i) => {
    const previous = legs[i - 1];
    if (previous === undefined) return [leg];
    const change = turnBetween(previous.headingTo, leg.headingFrom);
    if (Math.abs(change) < 0.02) return [leg];
    const seconds = (Math.abs(change) / Math.PI) * PROFILE.turnSeconds;
    return [pause(leg.phase, leg.from, previous.headingTo, leg.headingFrom, seconds), leg];
  });

/**
 * One visit: in from the south-west end, unload on the apron, back out towards
 * the south-west.
 */
export const visitLegs = (southWest: Ground, northEast: Ground, apron: Ground): readonly Leg[] => {
  const length = distance(southWest, northEast);
  const unit = { x: (northEast.x - southWest.x) / length, z: (northEast.z - southWest.z) / length };
  const along = (metres: number, agl = 0): Point => ({
    x: southWest.x + unit.x * metres,
    z: southWest.z + unit.z * metres,
    agl,
  });
  const abeam = along((apron.x - southWest.x) * unit.x + (apron.z - southWest.z) * unit.z);
  const parked = ground(apron);
  const entry = along(
    -PROFILE.approachFrom,
    Math.tan(PROFILE.glideSlope) * (PROFILE.approachFrom + PROFILE.touchdown),
  );
  const { taxiSpeed: taxi } = PROFILE;
  const arrival = withTurns([
    move(
      "approach",
      entry,
      along(PROFILE.touchdown),
      PROFILE.approachSpeed,
      PROFILE.touchdownSpeed,
    ),
    move(
      "landing",
      along(PROFILE.touchdown),
      along(PROFILE.landingEnd),
      PROFILE.touchdownSpeed,
      taxi,
    ),
    move("taxiing in", along(PROFILE.landingEnd), abeam, taxi, taxi),
    move("taxiing in", abeam, parked, taxi, taxi),
  ]);
  const parkedHeading = arrival.at(-1)?.headingTo ?? 0;
  const departure = withTurns([
    pause("unloading", parked, parkedHeading, parkedHeading, PROFILE.unloadSeconds),
    move("taxiing out", parked, abeam, taxi, taxi),
    move("taxiing out", abeam, along(length), taxi, taxi),
    move("taking off", along(length), along(length - PROFILE.takeoffRoll), 1, PROFILE.liftOffSpeed),
    move(
      "departing",
      along(length - PROFILE.takeoffRoll),
      along(length - PROFILE.climbTo, PROFILE.climbHeight),
      PROFILE.liftOffSpeed,
      PROFILE.climbSpeed,
    ),
  ]);
  return [...arrival, ...departure];
};

export const duration = (legs: readonly Leg[]): number =>
  legs.reduce((total, leg) => total + leg.seconds, 0);

/** Where the aircraft is a number of seconds into a visit, if it is in view. */
export const poseAt = (legs: readonly Leg[], seconds: number): Pose | undefined => {
  if (seconds < 0) return undefined;
  const [leg, ...rest] = legs;
  if (leg === undefined) return undefined;
  if (seconds > leg.seconds) return poseAt(rest, seconds - leg.seconds);
  const t = leg.seconds === 0 ? 0 : seconds / leg.seconds;
  // Distance covered under constant acceleration.
  const mean = leg.speedFrom + leg.speedTo;
  const covered =
    mean === 0 ? t : (2 * leg.speedFrom * t + (leg.speedTo - leg.speedFrom) * t * t) / mean;
  const mix = (a: number, b: number) => a + (b - a) * covered;
  const agl = mix(leg.from.agl, leg.to.agl);
  const run = distance(leg.from, leg.to);
  return {
    phase: leg.phase,
    x: mix(leg.from.x, leg.to.x),
    z: mix(leg.from.z, leg.to.z),
    agl,
    heading: leg.headingFrom + turnBetween(leg.headingFrom, leg.headingTo) * t,
    pitch: run === 0 ? 0 : Math.atan2(leg.to.agl - leg.from.agl, run),
    gearDown: leg.phase !== "departing" || agl < PROFILE.gearUpAbove,
    rampOpen: leg.phase === "unloading",
  };
};

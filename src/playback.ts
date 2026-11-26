import type { DayPlan } from "./schedule.ts";

export type Playback = Readonly<{
  /** Which timeline entry is showing. */
  entry: number;
  /** Time of day being shown, in seconds after local midnight. */
  clock: number;
  /** Real seconds spent on this entry. */
  watched: number;
  /** Real seconds the finished result has been on screen. */
  held: number;
}>;

export type Settings = Readonly<{ speed: number; wholeDay: boolean; entries: number }>;

/** Minimum real seconds on each entry, so its text can be read. */
export const READING_SECONDS = 10;
/** How long the end of the last delivery stays on screen, in real seconds. */
export const HOLD_SECONDS = 6;
/** Unloading is long and still, so it runs this many times faster. */
export const UNLOADING_BOOST = 8;
/** Road journeys with no aircraft in view run this many times faster. */
export const TRUCK_BOOST = 8;
const LEAD_IN = 3;
const DAY_START = 7 * 3600;

export const enter = (entry: number, plan: DayPlan): Playback => ({
  entry,
  clock: plan.starts[0] === undefined ? DAY_START : plan.starts[0] - LEAD_IN,
  watched: 0,
  held: 0,
});

/** The visit in progress at a time of day, as an index into the day's starts. */
export const activeVisit = (plan: DayPlan, clock: number, visitSeconds: number): number =>
  plan.starts.findIndex((start) => clock >= start && clock <= start + visitSeconds);

export const deliveredBy = (plan: DayPlan, clock: number, unloadedAfter: number): number =>
  plan.starts.filter((start) => clock >= start + unloadedAfter).length * plan.tonnesPerFlight;

/** How one flight plays out, in seconds after its arrival. */
export type Visit = Readonly<{
  /** How long the aircraft is in view. */
  seconds: number;
  unloading: readonly [number, number];
  /** When the last of its cargo has been delivered. */
  settled: number;
  /** A fixed rate multiplier, in place of the unloading and road ones. */
  boost?: number;
}>;

/**
 * Moves time on by some real seconds. Empty stretches between flights are
 * skipped. Moves to the next entry once the first flight's deliveries (or the
 * whole day's) have been shown and left on screen.
 */
export const advance = (
  state: Playback,
  realSeconds: number,
  plan: DayPlan,
  settings: Settings,
  visit: Visit,
  planOf: (entry: number) => DayPlan,
): Playback => {
  const index = activeVisit(plan, state.clock, visit.seconds);
  const into = state.clock - (plan.starts[index] ?? 0);
  const unloading = index >= 0 && into >= visit.unloading[0] && into < visit.unloading[1];
  const trucksOnly = index < 0 && activeVisit(plan, state.clock, visit.settled) >= 0;
  const boost = visit.boost ?? (unloading ? UNLOADING_BOOST : trucksOnly ? TRUCK_BOOST : 1);
  const clock = state.clock + realSeconds * settings.speed * boost;
  const watched = state.watched + realSeconds;

  const last = settings.wholeDay ? plan.starts.at(-1) : plan.starts[0];
  const end = last === undefined ? undefined : last + visit.settled;
  const finished = end !== undefined && clock >= end;
  const held = finished ? state.held + realSeconds : 0;
  const seen = end === undefined || held >= HOLD_SECONDS;
  if (seen && watched >= READING_SECONDS) {
    const next = (state.entry + 1) % Math.max(settings.entries, 1);
    return enter(next, planOf(next));
  }
  // Time stands still once the last delivery is made.
  if (finished) return { entry: state.entry, clock: end, watched, held };
  const upcoming = plan.starts.find((start) => start > clock);
  const idle = activeVisit(plan, clock, visit.settled) < 0;
  const skip = idle && upcoming !== undefined && upcoming - clock > LEAD_IN;
  return { entry: state.entry, clock: skip ? upcoming - LEAD_IN : clock, watched, held };
};

export const formatClock = (seconds: number): string =>
  [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");

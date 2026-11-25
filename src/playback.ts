import type { DayPlan } from "./schedule.ts";

export type Playback = Readonly<{
  /** Which timeline entry is showing. */
  entry: number;
  /** Time of day being shown, in seconds after local midnight. */
  clock: number;
  /** Real seconds spent on this entry. */
  watched: number;
}>;

export type Settings = Readonly<{ speed: number; wholeDay: boolean; entries: number }>;

/** Minimum real seconds on each entry, so its text can be read. */
export const READING_SECONDS = 10;
/** Unloading is long and still, so it runs this many times faster. */
export const UNLOADING_BOOST = 8;
const LEAD_IN = 3;
const DAY_START = 7 * 3600;

export const enter = (entry: number, plan: DayPlan): Playback => ({
  entry,
  clock: plan.starts[0] === undefined ? DAY_START : plan.starts[0] - LEAD_IN,
  watched: 0,
});

/** The visit in progress at a time of day, as an index into the day's starts. */
export const activeVisit = (plan: DayPlan, clock: number, visitSeconds: number): number =>
  plan.starts.findIndex((start) => clock >= start && clock <= start + visitSeconds);

export const deliveredBy = (plan: DayPlan, clock: number, unloadedAfter: number): number =>
  plan.starts.filter((start) => clock >= start + unloadedAfter).length * plan.tonnesPerFlight;

/**
 * Moves time on by some real seconds. Empty stretches between aircraft are
 * skipped. Moves to the next entry once the first visit (or the whole day) has
 * been shown.
 */
export const advance = (
  state: Playback,
  realSeconds: number,
  plan: DayPlan,
  settings: Settings,
  visit: Readonly<{ seconds: number; unloading: readonly [number, number] }>,
  planOf: (entry: number) => DayPlan,
): Playback => {
  const index = activeVisit(plan, state.clock, visit.seconds);
  const into = state.clock - (plan.starts[index] ?? 0);
  const unloading = index >= 0 && into >= visit.unloading[0] && into < visit.unloading[1];
  const rate = settings.speed * (unloading ? UNLOADING_BOOST : 1);
  const clock = state.clock + realSeconds * rate;
  const watched = state.watched + realSeconds;

  const last = settings.wholeDay ? plan.starts.at(-1) : plan.starts[0];
  const shown = last === undefined || clock > last + visit.seconds;
  if (shown && watched >= READING_SECONDS) {
    const next = (state.entry + 1) % Math.max(settings.entries, 1);
    return enter(next, planOf(next));
  }
  const upcoming = plan.starts.find((start) => start > clock);
  const idle = activeVisit(plan, clock, visit.seconds) < 0;
  const skip = !shown && idle && upcoming !== undefined && upcoming - clock > LEAD_IN;
  return { entry: state.entry, clock: skip ? upcoming - LEAD_IN : clock, watched };
};

export const formatClock = (seconds: number): string =>
  [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");

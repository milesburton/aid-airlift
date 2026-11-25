import type { Citation } from "./facts.ts";

export type Period = Readonly<{
  from: string;
  to: string;
  flightsPerDay: number;
  tonnesPerFlight: number;
  basis: string;
  why: string;
  citations: readonly Citation[];
}>;

export type Reconstruction = Readonly<{
  before: string;
  after: string;
  periods: readonly Period[];
}>;

export type DayPlan = Readonly<{
  /** Arrival times, in seconds after local midnight. */
  starts: readonly number[];
  tonnesPerFlight: number;
  basis: string;
  why: string;
  citations: readonly Citation[];
}>;

const FIRST_ARRIVAL = 7 * 3600;
/** Arrivals are spaced across this much daylight. */
const FLYING_WINDOW = 9 * 3600;

/** The reconstructed flights into Baidoa on one date. */
export const planFor = (data: Reconstruction, date: string): DayPlan => {
  const period = data.periods.find((p) => p.from <= date && date <= p.to);
  if (period === undefined) {
    const why = date < (data.periods[0]?.from ?? "") ? data.before : data.after;
    return { starts: [], tonnesPerFlight: 0, basis: "none", why, citations: [] };
  }
  const { flightsPerDay, tonnesPerFlight, basis, why, citations } = period;
  const starts = Array.from(
    { length: flightsPerDay },
    (_, i) => FIRST_ARRIVAL + i * (FLYING_WINDOW / flightsPerDay),
  );
  return { starts, tonnesPerFlight, basis, why, citations };
};

const dayAfter = (date: string): string =>
  new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/** Lists gaps, overlaps and unsourced periods. Empty means valid. */
export const scheduleProblems = (
  data: Reconstruction,
  sourceIds: readonly string[],
): readonly string[] =>
  data.periods.flatMap((p, i) => {
    const previous = data.periods[i - 1];
    return [
      ...(p.from <= p.to ? [] : [`${p.from}: ends before it starts`]),
      ...(previous === undefined || dayAfter(previous.to) === p.from
        ? []
        : [`${p.from}: does not follow ${previous.to}`]),
      ...(["reported", "extrapolated", "assumed"].includes(p.basis)
        ? []
        : [`${p.from}: unknown basis`]),
      ...(p.citations.length > 0 ? [] : [`${p.from}: no source`]),
      ...p.citations
        .filter((c) => !sourceIds.includes(c.source))
        .map((c) => `${p.from}: missing source ${c.source}`),
    ];
  });

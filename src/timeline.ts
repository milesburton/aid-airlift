type Dated = Readonly<{ date: string }>;

/** Oldest first. ISO dates sort correctly as text. */
export const chronological = <T extends Dated>(items: readonly T[]): readonly T[] =>
  [...items].sort((a, b) => a.date.localeCompare(b.date));

/**
 * The newest image taken on or before a date, so the map never shows the
 * future. Falls back to the earliest image.
 */
export const sceneFor = <T extends Dated>(scenes: readonly T[], date: string): T => {
  const ordered = chronological(scenes);
  const scene = ordered.findLast((s) => s.date <= date) ?? ordered[0];
  if (scene === undefined) throw new Error("No imagery");
  return scene;
};

/** The next position during automatic playback, returning to the start at the end. */
export const nextIndex = (index: number, length: number): number =>
  length === 0 ? 0 : (index + 1) % length;

const MONTH = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const DAY = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export const formatDate = (date: string, precision = "day"): string =>
  (precision === "month" ? MONTH : DAY).format(new Date(`${date}T00:00:00Z`));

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

const MONTH = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const YEAR = new Intl.DateTimeFormat("en-GB", { year: "numeric", timeZone: "UTC" });
const DAY = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export const formatDate = (date: string, precision = "day"): string =>
  (precision === "year" ? YEAR : precision === "month" ? MONTH : DAY).format(
    new Date(`${date}T00:00:00Z`),
  );

/** The story's two parts, divided at the handover to the United Nations. */
export const partOf = (date: string): string =>
  date < "1993-05-04"
    ? "Part 1: relief and stabilisation"
    : "Part 2: escalation, combat and withdrawal";

export type AreaId = "baidoa" | "mogadishu";

/**
 * Which map tells an entry. National events stay on Baidoa in the first part
 * and on Mogadishu in the second.
 */
export const areaFor = (place: string, date: string): AreaId =>
  place === "mogadishu" || (place === "somalia" && partOf(date).startsWith("Part 2"))
    ? "mogadishu"
    : "baidoa";

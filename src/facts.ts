export type Confidence = "confirmed" | "reported" | "disputed" | "unverified";
export type Access = "read" | "search-summary";
export type Citation = Readonly<{ source: string; locator: string }>;
export type Source = Readonly<{
  id: string;
  title: string;
  publisher: string;
  date: string;
  url: string;
  access: string;
  kind: string;
}>;
export type RelayEvent = Readonly<{
  id: string;
  date: string;
  precision: string;
  place: string;
  title: string;
  summary: string;
  confidence: string;
  citations: readonly Citation[];
}>;
export type Figure = Readonly<{
  id: string;
  title: string;
  confidence: string;
  values: readonly Readonly<{ value: string; citations: readonly Citation[] }>[];
  note: string;
}>;

const CONFIDENCE: readonly string[] = ["confirmed", "reported", "disputed", "unverified"];

/** Lists every way the fact base breaks its own rules. Empty means valid. */
export const problems = (
  sources: readonly Source[],
  events: readonly RelayEvent[],
  figures: readonly Figure[],
): readonly string[] => {
  const byId = new Map(sources.map((s) => [s.id, s]));
  const duplicates = (ids: readonly string[]) =>
    ids.filter((id, i) => ids.indexOf(id) !== i).map((id) => `duplicate id: ${id}`);

  const check = (id: string, confidence: string, citations: readonly Citation[]) => [
    ...(CONFIDENCE.includes(confidence) ? [] : [`${id}: unknown confidence`]),
    ...(citations.length > 0 ? [] : [`${id}: no source`]),
    ...citations.filter((c) => !byId.has(c.source)).map((c) => `${id}: missing source ${c.source}`),
    // Nothing may be presented as established on the strength of an unread source.
    ...(confidence !== "unverified" &&
    confidence !== "disputed" &&
    citations.length > 0 &&
    citations.every((c) => byId.get(c.source)?.access !== "read")
      ? [`${id}: relies only on unread sources`]
      : []),
  ];

  return [
    ...duplicates(sources.map((s) => s.id)),
    ...duplicates(events.map((e) => e.id)),
    ...events.flatMap((e) => [
      ...check(e.id, e.confidence, e.citations),
      ...(Number.isNaN(Date.parse(e.date)) ? [`${e.id}: bad date`] : []),
    ]),
    ...figures.flatMap((f) => [
      ...f.values.flatMap((v) => check(f.id, f.confidence, v.citations)),
      ...(f.confidence === "disputed" && f.values.length < 2
        ? [`${f.id}: disputed needs two values`]
        : []),
    ]),
  ];
};

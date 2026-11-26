import type { BattleScene } from "./battle.ts";
import { type FoodState, personDays } from "./distribution.ts";
import type { Citation, Figure, RelayEvent, Source } from "./facts.ts";
import type { DayPlan } from "./schedule.ts";
import { formatDate, partOf } from "./timeline.ts";

const escapeHtml = (text: string): string =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const citationList = (citations: readonly Citation[], sources: readonly Source[]): string =>
  `<ul>${citations
    .map(({ source, locator }) => {
      const s = sources.find((candidate) => candidate.id === source);
      if (s === undefined) return "";
      const unread = s.access === "read" ? "" : " (original not yet read)";
      const where = locator === "" ? "" : `, ${escapeHtml(locator)}`;
      return `<li><a href="${escapeHtml(s.url)}" target="_blank" rel="noreferrer">${escapeHtml(s.publisher)}</a>${where}${unread}</li>`;
    })
    .join("")}</ul>`;

export const eventHtml = (
  event: RelayEvent,
  sources: readonly Source[],
  onMap: boolean,
): string => `<p><small>${partOf(event.date)}</small></p>
<p>${formatDate(event.date, event.precision)}</p>
<h2>${escapeHtml(event.title)}</h2>
<span class="badge">${escapeHtml(event.confidence)}</span>
<p>${escapeHtml(event.summary)}</p>
${onMap ? "" : "<p><em>This did not happen within the area shown.</em></p>"}
${citationList(event.citations, sources)}`;

export const figuresHtml = (figures: readonly Figure[], sources: readonly Source[]): string =>
  figures
    .map(
      (
        f,
      ) => `<section><h2>${escapeHtml(f.title)}</h2><span class="badge">${escapeHtml(f.confidence)}</span>
${f.values.map((v) => `<p>${escapeHtml(v.value)}</p>${citationList(v.citations, sources)}`).join("")}
<p><em>${escapeHtml(f.note)}</em></p></section>`,
    )
    .join("");

export const basisHtml = (plan: DayPlan, sources: readonly Source[]): string => {
  const rate =
    plan.starts.length === 0
      ? "<p>No flights are shown on this date.</p>"
      : `<p>${plan.starts.length} a day, ${plan.tonnesPerFlight} t each. Rate: <strong>${escapeHtml(plan.basis)}</strong>.</p>`;
  return `${rate}<p>${escapeHtml(plan.why)}</p>${citationList(plan.citations, sources)}`;
};

export const foodHtml = (
  state: FoodState,
  rationKg: number,
  range: Readonly<{ least: number; most: number }> | undefined,
  outside: string,
): string => {
  const delivered = state.kitchen + state.village;
  const rows: readonly (readonly [string, number])[] = [
    ["Waiting at the airstrip", state.airstrip],
    ["On the road", state.road],
    ["At the warehouse", state.warehouse],
    ["Reached town kitchens", state.kitchen],
    ["Reached villages", state.village],
  ];
  const table = rows
    .map(([name, t]) => `<tr><th scope="row">${name}</th><td>${t.toFixed(1)} t</td></tr>`)
    .join("");
  const people = (tonnes: number) => personDays(tonnes, rationKg).toLocaleString("en-GB");
  const losses = range
    ? `<p class="warning">With the losses reported, only <strong>${range.least.toFixed(1)} to ${range.most.toFixed(1)} t</strong> of what has arrived would reach the intended people: enough for about <strong>${people(range.least)} to ${people(range.most)}</strong> people for one day.</p>`
    : `<p class="warning">${escapeHtml(outside)}</p>`;
  return `<table>${table}</table><p>Without any loss, and if all of it were dry food, what has arrived would feed about <strong>${people(delivered)}</strong> people for one day.</p>${losses}`;
};

export const incidentHtml = (
  text: Readonly<{ title: string; reported: string; assumed: string }>,
  progress: string,
): string => `<h3>${escapeHtml(text.title)}</h3>
${progress === "" ? "" : `<p><strong>${escapeHtml(progress)}</strong></p>`}
<p><strong>Reported:</strong> ${escapeHtml(text.reported)}</p>
<p><strong>Assumed:</strong> ${escapeHtml(text.assumed)}</p>`;

export const placesHtml = (
  places: readonly Readonly<{
    name: string;
    confidence: string;
    basis: string;
    citations: readonly Citation[];
  }>[],
  sources: readonly Source[],
): string =>
  places
    .map(
      (p) => `<h3>${escapeHtml(p.name)} <span class="badge">${escapeHtml(p.confidence)}</span></h3>
<p>${escapeHtml(p.basis)}</p>${citationList(p.citations, sources)}`,
    )
    .join("");

export const momentHtml = (
  scene: BattleScene,
  titles: readonly string[],
  sources: readonly Source[],
): string => {
  const { moment, index, count } = scene;
  const list = titles
    .map((title, i) =>
      i === index
        ? `<li aria-current="step"><strong>${escapeHtml(title)}</strong></li>`
        : `<li>${escapeHtml(title)}</li>`,
    )
    .join("");
  return `<p>Key moment ${index + 1} of ${count}</p>
<h3>${escapeHtml(moment.title)}</h3>
<p><strong>Reported:</strong> ${escapeHtml(moment.reported)}</p>
<p><strong>Assumed:</strong> ${escapeHtml(moment.assumed)}</p>
${citationList(moment.citations, sources)}
<ol>${list}</ol>`;
};

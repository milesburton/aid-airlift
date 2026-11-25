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

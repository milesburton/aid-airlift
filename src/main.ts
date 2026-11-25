import events from "../data/events.json";
import figures from "../data/figures.json";
import gaps from "../data/gaps.json";
import places from "../data/places.json";
import reconstruction from "../data/reconstruction.json";
import sources from "../data/sources.json";
import { loadAircraft } from "./aircraft.ts";
import { duration, poseAt, visitLegs } from "./flightpath.ts";
import { type BoundingBox, runwayEnds, toLocal, type Way } from "./geo.ts";
import { createMap } from "./map.ts";
import { basisHtml, eventHtml, figuresHtml } from "./panel.ts";
import {
  activeVisit,
  advance,
  deliveredBy,
  enter,
  formatClock,
  type Playback,
} from "./playback.ts";
import { planFor } from "./schedule.ts";
import { chronological, formatDate, sceneFor } from "./timeline.ts";

/** Propeller turn per frame, in radians. */
const PROP_STEP = 2.2;

const element = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const found = document.getElementById(id);
  if (found === null) throw new Error(`Missing element #${id}`);
  return found as T;
};

const asset = (path: string) => `${import.meta.env.BASE_URL}${path}`;

const load = async (path: string): Promise<Response> => {
  const response = await fetch(asset(`geo/${path}`));
  if (!response.ok) throw new Error(`Could not load ${path}: HTTP ${response.status}`);
  return response;
};

/** Where flights start and finish on the ground, from the mapped airfield. */
const airfield = (box: BoundingBox, ways: readonly Way[]) => {
  const local = (way: Way) => way.points.map(([lon, lat]) => toLocal(box, lon, lat));
  const reference = places.find((p) => p.id === "airstrip");
  if (!reference) throw new Error("The airfield reference point is missing");
  const [southWest, northEast] = runwayEnds(ways).map(([lon, lat]) => toLocal(box, lon, lat));
  const origin = toLocal(box, reference.lon, reference.lat);
  const [apron] = ways
    .filter((w) => w.kind === "apron")
    .map((way) => {
      const points = local(way);
      const mean = (pick: (p: { x: number; z: number }) => number) =>
        points.reduce((total, p) => total + pick(p), 0) / points.length;
      return { x: mean((p) => p.x), z: mean((p) => p.z) };
    })
    .sort(
      (a, b) =>
        Math.hypot(a.x - origin.x, a.z - origin.z) - Math.hypot(b.x - origin.x, b.z - origin.z),
    );
  if (!southWest || !northEast || !apron) throw new Error("The map data has no apron");
  return visitLegs(southWest, northEast, apron);
};

const start = async () => {
  const [meta, osm, terrain] = await Promise.all([
    load("meta.json").then((r) => r.json()),
    load("osm.json").then((r) => r.json()),
    load("terrain.bin").then((r) => r.arrayBuffer()),
  ]);
  const box = meta.bbox as BoundingBox;
  const grid = { width: meta.width, height: meta.height, values: new Float32Array(terrain) };
  const town = (osm.towns as { name: string; lat: number; lon: number }[])[0];
  const markers = [
    ...places.map((p) => ({ id: p.id, label: p.name, lat: p.lat, lon: p.lon })),
    ...(town ? [{ id: "baidoa", label: "Baidoa town", lat: town.lat, lon: town.lon }] : []),
  ];

  const map = createMap(
    element("map"),
    box,
    grid,
    meta.elevation.min,
    osm.ways as Way[],
    markers,
    (metresPerPixel, northAngle) => {
      const nice = [20, 50, 100, 200, 500, 1000, 2000, 5000].findLast(
        (m) => m / metresPerPixel <= 160,
      );
      const length = nice ?? 20;
      element("scale-bar").style.width = `${length / metresPerPixel}px`;
      element("scale-label").textContent = length >= 1000 ? `${length / 1000} km` : `${length} m`;
      element("north").style.transform = `rotate(${northAngle}rad)`;
    },
  );

  const legs = airfield(box, osm.ways as Way[]);
  const before = legs.findIndex((leg) => leg.phase === "unloading");
  const unloadStart = duration(legs.slice(0, before));
  const unloadEnd = unloadStart + (legs[before]?.seconds ?? 0);
  const visit = { seconds: duration(legs), unloading: [unloadStart, unloadEnd] as const };

  const scenes = meta.scenes as { date: string; satellite: string }[];
  const [show, aircraft] = await Promise.all([
    Promise.all(
      scenes.map(
        async (s) => [s.date, await map.imagery(asset(`geo/landsat-${s.date}.png`))] as const,
      ),
    ).then((entries) => new Map(entries)),
    loadAircraft(asset("models/c130/")),
  ]);
  map.addAircraft(aircraft);

  const ordered = chronological(events);
  const plans = ordered.map((e) => planFor(reconstruction, e.date));
  const planOf = (entry: number) => {
    const plan = plans[entry];
    if (!plan) throw new Error(`No timeline entry ${entry}`);
    return plan;
  };

  const slider = element<HTMLInputElement>("timeline");
  slider.max = String(ordered.length - 1);
  const speed = element<HTMLSelectElement>("speed");
  const wholeDay = element<HTMLInputElement>("whole-day");

  /** Updates everything that only changes between timeline entries. */
  const showEntry = (entry: number) => {
    const event = ordered[entry];
    if (!event) return;
    const scene = sceneFor(scenes, event.date);
    show.get(scene.date)?.();
    slider.value = String(entry);
    map.highlight(event.place);
    element("scene-date").textContent =
      `Image taken ${formatDate(scene.date)} by ${scene.satellite}`;
    element("event").innerHTML = eventHtml(
      event,
      sources,
      event.place === "area" || markers.some((m) => m.id === event.place),
    );
    element("flight-basis").innerHTML = basisHtml(planOf(entry), sources);
  };

  /** Updates everything that moves. */
  const frame = (state: Playback, spin: number) => {
    const plan = planOf(state.entry);
    const index = activeVisit(plan, state.clock, visit.seconds);
    const pose = poseAt(legs, state.clock - (plan.starts[index] ?? Number.POSITIVE_INFINITY));
    map.fly(pose, spin);
    element("clock").textContent =
      plan.starts.length > 0 ? `Local time ${formatClock(state.clock)} (reconstructed)` : "";
    const delivered = deliveredBy(plan, state.clock, unloadEnd);
    const now = pose
      ? `Flight ${index + 1} of ${plan.starts.length}: ${pose.phase}.`
      : "No aircraft in view.";
    const total = plan.starts.length > 0 ? ` Unloaded so far: ${delivered} t.` : "";
    const text = `${now}${total}`;
    if (element("flight-now").textContent !== text) element("flight-now").textContent = text;
  };

  const play = element<HTMLButtonElement>("play");
  // The only mutable state: where playback has got to.
  let state = enter(0, planOf(0));
  let playing = true;
  let spin = 0;
  let last = performance.now();

  const go = (next: Playback) => {
    const changed = next.entry !== state.entry;
    state = next;
    if (changed) showEntry(state.entry);
  };

  const tick = (time: number) => {
    // Capped so that a background tab does not jump ahead.
    const seconds = Math.min((time - last) / 1000, 0.1);
    last = time;
    if (playing) {
      go(
        advance(
          state,
          seconds,
          planOf(state.entry),
          { speed: Number(speed.value), wholeDay: wholeDay.checked, entries: ordered.length },
          visit,
          planOf,
        ),
      );
      spin += PROP_STEP;
      frame(state, spin);
    }
    requestAnimationFrame(tick);
  };

  play.addEventListener("click", () => {
    playing = !playing;
    play.textContent = playing ? "Pause" : "Play";
  });
  slider.addEventListener("input", () => {
    const entry = Number(slider.value);
    go(enter(entry, planOf(entry)));
    frame(state, spin);
  });
  const toggle = (id: string, apply: (on: boolean) => void) =>
    element<HTMLInputElement>(id).addEventListener("change", (e) => {
      apply((e.target as HTMLInputElement).checked);
      frame(state, spin);
    });
  toggle("follow", (on) => map.follow(on));
  toggle("runway", (on) => map.layer("runway", on));
  toggle("roads", (on) => map.layer("roads", on));
  toggle("relief", (on) => map.exaggerate(on ? 5 : 1));
  element("rotate-left").addEventListener("click", () => map.rotate(-1));
  element("rotate-right").addEventListener("click", () => map.rotate(1));

  element("figures").innerHTML = figuresHtml(figures, sources);
  element("gaps").replaceChildren(
    ...gaps.map((gap) => Object.assign(document.createElement("li"), { textContent: gap })),
  );
  element("assumptions").replaceChildren(
    ...reconstruction.assumptions.flatMap(({ item, value, why }) => [
      Object.assign(document.createElement("dt"), { textContent: item }),
      Object.assign(document.createElement("dd"), { textContent: `${value}. ${why}` }),
    ]),
  );
  showEntry(0);
  frame(state, spin);
  requestAnimationFrame(tick);
  document.body.dataset.ready = "true";
};

start().catch((error: unknown) => {
  element("event").textContent =
    `The map could not start. ${error instanceof Error ? error.message : String(error)}`;
});

import events from "../data/events.json";
import figures from "../data/figures.json";
import gaps from "../data/gaps.json";
import places from "../data/places.json";
import sources from "../data/sources.json";
import type { BoundingBox } from "./geo.ts";
import { createMap, type Way } from "./map.ts";
import { eventHtml, figuresHtml } from "./panel.ts";
import { chronological, formatDate, nextIndex, sceneFor } from "./timeline.ts";

const SECONDS_PER_EVENT = 8;

const element = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const found = document.getElementById(id);
  if (found === null) throw new Error(`Missing element #${id}`);
  return found as T;
};

const load = async (path: string): Promise<Response> => {
  const response = await fetch(`${import.meta.env.BASE_URL}geo/${path}`);
  if (!response.ok) throw new Error(`Could not load ${path}: HTTP ${response.status}`);
  return response;
};

const start = async () => {
  const [meta, osm, terrain] = await Promise.all([
    load("meta.json").then((r) => r.json()),
    load("osm.json").then((r) => r.json()),
    load("terrain.bin").then((r) => r.arrayBuffer()),
  ]);
  const grid = { width: meta.width, height: meta.height, values: new Float32Array(terrain) };
  const town = (osm.towns as { name: string; lat: number; lon: number }[])[0];
  const markers = [
    ...places.map((p) => ({ id: p.id, label: p.name, lat: p.lat, lon: p.lon })),
    ...(town ? [{ id: "baidoa", label: "Baidoa town", lat: town.lat, lon: town.lon }] : []),
  ];

  const map = createMap(
    element("map"),
    meta.bbox as BoundingBox,
    grid,
    meta.elevation.min,
    osm.ways as Way[],
    markers,
    (metresPerPixel, northAngle) => {
      const nice = [100, 200, 500, 1000, 2000, 5000].findLast((m) => m / metresPerPixel <= 160);
      const length = nice ?? 100;
      element("scale-bar").style.width = `${length / metresPerPixel}px`;
      element("scale-label").textContent = length >= 1000 ? `${length / 1000} km` : `${length} m`;
      element("north").style.transform = `rotate(${northAngle}rad)`;
    },
  );

  const scenes = meta.scenes as { date: string; satellite: string }[];
  const show = new Map(
    await Promise.all(
      scenes.map(
        async (s) =>
          [
            s.date,
            await map.imagery(`${import.meta.env.BASE_URL}geo/landsat-${s.date}.png`),
          ] as const,
      ),
    ),
  );

  const ordered = chronological(events);
  const slider = element<HTMLInputElement>("timeline");
  slider.max = String(ordered.length - 1);

  const select = (index: number) => {
    const event = ordered[index];
    if (event === undefined) return;
    const scene = sceneFor(scenes, event.date);
    show.get(scene.date)?.();
    slider.value = String(index);
    map.highlight(event.place);
    element("scene-date").textContent =
      `Image taken ${formatDate(scene.date)} by ${scene.satellite}`;
    element("event").innerHTML = eventHtml(
      event,
      sources,
      event.place === "area" || markers.some((m) => m.id === event.place),
    );
  };

  const play = element<HTMLButtonElement>("play");
  // The only mutable state: the playback timer.
  let timer: number | undefined;
  const setPlaying = (playing: boolean) => {
    window.clearInterval(timer);
    timer = playing
      ? window.setInterval(
          () => select(nextIndex(Number(slider.value), ordered.length)),
          SECONDS_PER_EVENT * 1000,
        )
      : undefined;
    play.textContent = playing ? "Pause" : "Play";
  };

  play.addEventListener("click", () => setPlaying(timer === undefined));
  slider.addEventListener("input", () => {
    setPlaying(false);
    select(Number(slider.value));
  });
  const toggle = (id: string, apply: (on: boolean) => void) =>
    element<HTMLInputElement>(id).addEventListener("change", (e) =>
      apply((e.target as HTMLInputElement).checked),
    );
  toggle("runway", (on) => map.layer("runway", on));
  toggle("roads", (on) => map.layer("roads", on));
  toggle("relief", (on) => map.exaggerate(on ? 5 : 1));
  element("rotate-left").addEventListener("click", () => map.rotate(-1));
  element("rotate-right").addEventListener("click", () => map.rotate(1));

  element("figures").innerHTML = figuresHtml(figures, sources);
  element("gaps").replaceChildren(
    ...gaps.map((gap) => Object.assign(document.createElement("li"), { textContent: gap })),
  );
  select(0);
  setPlaying(true);
  document.body.dataset.ready = "true";
};

start().catch((error: unknown) => {
  element("event").textContent =
    `The map could not start. ${error instanceof Error ? error.message : String(error)}`;
});

import battleData from "../data/battle.json";
import events from "../data/events.json";
import figures from "../data/figures.json";
import gaps from "../data/gaps.json";
import places from "../data/places.json";
import reconstruction from "../data/reconstruction.json";
import sources from "../data/sources.json";
import { loadAircraft, loadHelicopter } from "./aircraft.ts";
import {
  type Battle,
  battleAt,
  formatBattleTime,
  MOMENT_UNITS,
  momentsOf,
  placeKnown,
} from "./battle.ts";
import { foodAt, type Trip, tripsFor } from "./distribution.ts";
import { duration, type Ground, poseAt, visitLegs } from "./flightpath.ts";
import { type BoundingBox, runwayEnds, toLocal, type Way } from "./geo.ts";
import { type Incident, sceneAt, secondsOf } from "./incidents.ts";
import { reaching } from "./losses.ts";
import { createMap } from "./map.ts";
import {
  basisHtml,
  eventHtml,
  figuresHtml,
  foodHtml,
  incidentHtml,
  momentHtml,
  placesHtml,
} from "./panel.ts";
import {
  activeVisit,
  advance,
  deliveredBy,
  enter,
  formatClock,
  type Playback,
} from "./playback.ts";
import { planFor } from "./schedule.ts";
import { placeSites, roadFromSouthEast, roadRoutes } from "./sites.ts";
import { type AreaId, areaFor, chronological, formatDate, sceneFor } from "./timeline.ts";

/** Propeller turn per frame, in radians. */
const PROP_STEP = 2.2;
/** View height, in metres, when centred on a Mogadishu site. */
const SITE_SPAN = 2600;
const LABEL_SIDES: Readonly<Record<string, "below" | "right">> = {
  hotel: "below",
  "crash-1": "right",
  "crash-2": "below",
};
const AREA_NAMES = { baidoa: "Baidoa, Somalia", mogadishu: "Mogadishu, Somalia" } as const;
const battle = battleData as unknown as Battle;
/** Rotor turn per frame, in radians. */
const ROTOR_STEP = 0.55;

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

/** The map data of one area. */
const loadArea = async (id: AreaId) => {
  const [meta, osm, terrain] = await Promise.all([
    load(`${id}/meta.json`).then((r) => r.json()),
    load(`${id}/osm.json`).then((r) => r.json()),
    load(`${id}/terrain.bin`).then((r) => r.arrayBuffer()),
  ]);
  return {
    box: meta.bbox as BoundingBox,
    grid: { width: meta.width, height: meta.height, values: new Float32Array(terrain) },
    base: meta.elevation.min as number,
    scenes: meta.scenes as { date: string; satellite: string }[],
    ways: osm.ways as Way[],
    towns: osm.towns as { place: string; lat: number; lon: number }[],
  };
};

const showScale = (metresPerPixel: number, northAngle: number) => {
  const nice = [20, 50, 100, 200, 500, 1000, 2000, 5000].findLast((m) => m / metresPerPixel <= 160);
  const length = nice ?? 20;
  element("scale-bar").style.width = `${length / metresPerPixel}px`;
  element("scale-label").textContent = length >= 1000 ? `${length / 1000} km` : `${length} m`;
  element("north").style.transform = `rotate(${northAngle}rad)`;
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
  return { legs: visitLegs(southWest, northEast, apron), apron };
};

const start = async () => {
  const [baidoa, mogadishu] = await Promise.all([loadArea("baidoa"), loadArea("mogadishu")]);
  const { box, ways, towns } = baidoa;
  const town = towns.find((t) => t.place === "city");
  if (!town) throw new Error("The map data has no town");
  const markersIn = (area: AreaId) =>
    places
      .filter((p) => p.area === area)
      .map(({ id, name, lat, lon }) => ({ id, label: name, lat, lon, side: LABEL_SIDES[id] }));
  const markers = [
    ...markersIn("baidoa"),
    { id: "baidoa", label: "Baidoa town", lat: town.lat, lon: town.lon },
  ];

  const mapOf = (
    id: AreaId,
    data: typeof baidoa,
    pins: Parameters<typeof createMap>[5],
    strip: boolean,
  ) => {
    const { box, grid, base, ways } = data;
    return createMap(element(`stage-${id}`), box, grid, base, ways, pins, showScale, { strip });
  };
  const map = mapOf("baidoa", baidoa, markers, true);

  const { legs, apron } = airfield(box, ways);
  const local = ({ lon, lat }: { lon: number; lat: number }): Ground => toLocal(box, lon, lat);
  const rules = reconstruction.distribution;
  const roads = ways
    .filter((w) => w.kind === "road")
    .map((w) => w.points.map(([lon, lat]) => toLocal(box, lon, lat)));
  const setting = {
    road: roadFromSouthEast(roads, local(town)),
    town: local(town),
    airstrip: apron,
  };
  const sites = placeSites(
    roads,
    apron,
    local(town),
    towns.filter((t) => t.place === "village").map(local),
    rules,
  );
  const before = legs.findIndex((leg) => leg.phase === "unloading");
  const unloadStart = duration(legs.slice(0, before));
  const unloadEnd = unloadStart + (legs[before]?.seconds ?? 0);
  const flight = { seconds: duration(legs), unloading: [unloadStart, unloadEnd] as const };

  // The second map is built while hidden, and sized when first shown.
  const maps = {
    baidoa: map,
    mogadishu: mapOf("mogadishu", mogadishu, markersIn("mogadishu"), false),
  };
  const imagery = async (id: AreaId, data: typeof baidoa) =>
    new Map(
      await Promise.all(
        data.scenes.map(
          async (s) =>
            [s.date, await maps[id].imagery(asset(`geo/${id}/landsat-${s.date}.png`))] as const,
        ),
      ),
    );
  const [baidoaImages, mogadishuImages, aircraft, helicopter] = await Promise.all([
    imagery("baidoa", baidoa),
    imagery("mogadishu", mogadishu),
    loadAircraft(asset("models/c130/")),
    loadHelicopter(asset("models/uh60/")),
  ]);
  const inMogadishu = ({ lon, lat }: { lon: number; lat: number }): Ground =>
    toLocal(mogadishu.box, lon, lat);
  const marked: Record<string, Ground> = Object.fromEntries(
    places.filter((p) => p.area === "mogadishu").map((p) => [p.id, inMogadishu(p)]),
  );
  const waypoints = Object.entries(battle.waypoints).map(([name, ends]) => {
    const points = ends.flatMap((end) => marked[end] ?? []);
    const mean = (pick: (p: Ground) => number) =>
      points.reduce((total, p) => total + pick(p) / points.length, 0);
    return [name, { x: mean((p) => p.x), z: mean((p) => p.z) }] as const;
  });
  const battlePlaces = { ...marked, ...Object.fromEntries(waypoints) };
  const battleSetting = {
    places: battlePlaces,
    route: roadRoutes(
      mogadishu.ways
        .filter((w) => w.kind === "road")
        .map((w) => w.points.map(([lon, lat]) => toLocal(mogadishu.box, lon, lat))),
      battlePlaces,
    ),
  };
  const craft = battle.helicopters.map((h) => {
    const copy = helicopter();
    maps.mogadishu.addHelicopter(h.id, h.name, copy.model);
    return { id: h.id, ...copy };
  });
  const views = {
    baidoa: { scenes: baidoa.scenes, images: baidoaImages },
    mogadishu: { scenes: mogadishu.scenes, images: mogadishuImages },
  };
  map.addAircraft(aircraft);
  map.addSites(sites);

  const ordered = chronological(events);
  const plans = ordered.map((e) => planFor(reconstruction, e.date));
  const runs = ordered.map((e, i): { trips: readonly Trip[]; settled: number } => {
    const plan = plans[i] ?? planFor(reconstruction, e.date);
    const trips = tripsFor(plan, e.date, unloadEnd, sites, rules);
    // The longest any flight of the day takes to be delivered.
    const settled = Math.max(
      flight.seconds,
      ...trips.map((t, n) => {
        const perFlight = trips.length / plan.starts.length;
        return t.arrives - (plan.starts[Math.floor(n / perFlight)] ?? 0);
      }),
    );
    return { trips, settled };
  });
  const incidents = reconstruction.incidents as unknown as readonly (Incident & {
    title: string;
    reported: string;
    assumed: string;
  })[];
  const incidentOf = (entry: number) => incidents.find((i) => i.event === ordered[entry]?.id);
  /** The event id of an entry that shows the battle. */
  const battleOf = (entry: number) => {
    const id = ordered[entry]?.id;
    return id !== undefined && id in battle.ends ? id : undefined;
  };
  const planOf = (entry: number) => {
    const plan = plans[entry];
    if (!plan) throw new Error(`No timeline entry ${entry}`);
    return plan;
  };
  /** What playback follows: the incident on an incident entry, else the flights. */
  const playOf = (entry: number) => {
    const incident = incidentOf(entry);
    const plan = planOf(entry);
    if (battleOf(entry)) return { ...plan, starts: [0] };
    return incident ? { ...plan, starts: [incident.startSeconds] } : plan;
  };
  const visitOf = (entry: number) => {
    const incident = incidentOf(entry);
    const fighting = battleOf(entry);
    if (fighting) {
      const settled = momentsOf(battle, fighting).length * MOMENT_UNITS;
      return { seconds: 0, unloading: [0, 0] as const, settled, boost: 1 };
    }
    return incident
      ? { seconds: 0, unloading: [0, 0] as const, settled: secondsOf(incident, setting) }
      : { ...flight, settled: runs[entry]?.settled ?? 0 };
  };

  const slider = element<HTMLInputElement>("timeline");
  slider.max = String(ordered.length - 1);
  const speed = element<HTMLSelectElement>("speed");
  const wholeDay = element<HTMLInputElement>("whole-day");

  /** Updates everything that only changes between timeline entries. */
  const showEntry = (entry: number) => {
    const event = ordered[entry];
    if (!event) return;
    const area = areaFor(event.place, event.date);
    const inBaidoa = area === "baidoa";
    element("stage-baidoa").hidden = !inBaidoa;
    element("stage-mogadishu").hidden = inBaidoa;
    for (const only of document.querySelectorAll<HTMLElement>(".baidoa-only")) {
      only.hidden = !inBaidoa;
    }
    element("flights").hidden = !inBaidoa;
    element("places").hidden = inBaidoa;
    element("area-name").textContent = AREA_NAMES[area];
    element("runway-name").textContent = inBaidoa
      ? "Airstrip (1992 survey)"
      : "Airfield (present day)";
    const shown = maps[area];
    shown.redraw();
    const { scenes, images } = views[area];
    const scene = sceneFor(scenes, event.date);
    images.get(scene.date)?.();
    slider.value = String(entry);
    element("scene-date").textContent =
      `Image taken ${formatDate(scene.date)} by ${scene.satellite}`;
    // Sites appear only from the date they became sites.
    const dated = places.filter((p) => p.area === area && (p.from ?? "") <= event.date);
    const site = dated.find((p) => (p.events as readonly string[]).includes(event.id));
    shown.show([...dated.map((p) => p.id), ...(inBaidoa ? ["baidoa"] : [])]);
    // Only the map on screen has a highlighted place.
    for (const m of Object.values(maps)) m.highlight("");
    shown.highlight(inBaidoa ? event.place : (site?.id ?? ""));
    if (!inBaidoa) shown.focus(site?.id, SITE_SPAN);
    element("places-list").innerHTML = inBaidoa ? "" : placesHtml(dated, sources);
    for (const only of document.querySelectorAll<HTMLElement>(".mogadishu-only")) {
      only.hidden = inBaidoa;
    }
    element("battle").hidden = !battleOf(entry);
    // The next frame frames the first moment afresh.
    shownMoment = "";
    element("event").innerHTML = eventHtml(
      event,
      sources,
      event.place === "area" ||
        event.place === "mogadishu" ||
        (inBaidoa && markers.some((m) => m.id === event.place)),
    );
    const incident = incidentOf(entry);
    element("incident").hidden = !incident;
    element("food").hidden = Boolean(incident) || !inBaidoa;
    if (!inBaidoa) element("incident").hidden = true;
    element("flight-basis").innerHTML = incident
      ? "<p>This entry shows an incident. The day's flights and food appear under other entries.</p>"
      : basisHtml(planOf(entry), sources);
    const { losses } = reconstruction;
    element("loss-basis").textContent = reaching(1, event.date, losses) ? losses.why : "";
  };

  let shownFood = "";

  let shownIncident = "";
  let shownMoment = "";

  /** Draws the battle for entries that have it, or clears it. */
  const fight = (state: Playback, spin: number) => {
    const event = battleOf(state.entry);
    if (!event) {
      maps.mogadishu.battle(undefined);
      return;
    }
    const now = battleAt(battle, event, state.clock, battleSetting);
    for (const h of craft) {
      const flying = now.helicopters.some((x) => x.id === h.id && !x.downed);
      if (flying) h.spin(spin * ROTOR_STEP);
    }
    maps.mogadishu.battle(now);
    element("clock").textContent = `${formatBattleTime(now.time)} (reconstructed)`;
    const focus = now.helicopters.find((h) => h.id === now.moment.focus);
    element("close-name").textContent = focus
      ? `${focus.name}, Black Hawk, close view. Movement reconstructed.`
      : "";
    if (shownMoment !== now.moment.id) {
      shownMoment = now.moment.id;
      const date = ordered[state.entry]?.date ?? "";
      maps.mogadishu.show(
        places
          .filter((x) => x.area === "mogadishu" && (x.from ?? "") <= date)
          .filter((x) => placeKnown(battle, x.shownWith, now.time))
          .map((x) => x.id),
      );
      const titles = momentsOf(battle, event).map((m) => m.title);
      element("moment").innerHTML = momentHtml(now, titles, sources);
      const points = now.moment.view.at.flatMap((name) => battlePlaces[name] ?? []);
      const centre = (pick: (p: Ground) => number) =>
        points.reduce((total, p) => total + pick(p) / points.length, 0);
      maps.mogadishu.lookAt({ x: centre((p) => p.x), z: centre((p) => p.z) }, now.moment.view.span);
    } else {
      maps.mogadishu.render();
    }
  };

  const write = (id: string, html: string, shown: string) => {
    // Rewritten only on change, so screen readers and selections are left alone.
    if (html !== shown) element(id).innerHTML = html;
    return html;
  };

  /** Updates everything that moves. */
  const frame = (state: Playback, spin: number) => {
    const plan = playOf(state.entry);
    const incident = incidentOf(state.entry);
    const index = incident ? -1 : activeVisit(plan, state.clock, flight.seconds);
    const pose = poseAt(legs, state.clock - (plan.starts[index] ?? Number.POSITIVE_INFINITY));
    const trips = incident ? [] : (runs[state.entry]?.trips ?? []);
    const food = foodAt(trips, state.clock, rules.speedKmh);
    const scene = incident
      ? sceneAt(incident, setting, state.clock - incident.startSeconds)
      : undefined;
    map.incident(scene);
    map.trucks(food.trucks, trips.length > 0);
    map.fly(pose, spin);
    element("clock").textContent =
      plan.starts.length > 0 ? `Local time ${formatClock(state.clock)} (reconstructed)` : "";

    fight(state, spin);
    if (battleOf(state.entry)) return;

    const delivered = deliveredBy(plan, state.clock, unloadEnd);
    const now = pose
      ? `Flight ${index + 1} of ${plan.starts.length}: ${pose.phase}.`
      : "No aircraft in view.";
    const total = !incident && plan.starts.length > 0 ? ` Unloaded so far: ${delivered} t.` : "";
    const text = `${now}${total}`;
    if (element("flight-now").textContent !== text) element("flight-now").textContent = text;

    if (incident) {
      const progress =
        incident.kind === "ambush" && scene
          ? `Taken: ${scene.taken} of about ${incident.trucks} trucks. Reached town: ${scene.arrived}.`
          : "";
      shownIncident = write("incident-text", incidentHtml(incident, progress), shownIncident);
    } else {
      const range = reaching(
        food.kitchen + food.village,
        ordered[state.entry]?.date ?? "",
        reconstruction.losses,
      );
      const html = foodHtml(food, rules.rationKgPerPersonDay, range, reconstruction.losses.outside);
      shownFood = write("food-now", html, shownFood);
    }
  };

  const play = element<HTMLButtonElement>("play");
  // The only mutable state: where playback has got to.
  let state = enter(0, playOf(0));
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
          playOf(state.entry),
          { speed: Number(speed.value), wholeDay: wholeDay.checked, entries: ordered.length },
          visitOf(state.entry),
          playOf,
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
    go(enter(entry, playOf(entry)));
    frame(state, spin);
  });
  const toggle = (id: string, apply: (on: boolean) => void) =>
    element<HTMLInputElement>(id).addEventListener("change", (e) => {
      apply((e.target as HTMLInputElement).checked);
      frame(state, spin);
    });
  toggle("follow", (on) => map.follow(on));
  toggle("distribution", (on) => {
    map.showDistribution(on);
    element("legend").hidden = !on;
  });
  toggle("battle-layer", (on) => {
    maps.mogadishu.showBattle(on);
    element("battle-legend").hidden = !on;
  });
  toggle("incidents", (on) => {
    map.showIncidents(on);
    element("incident-legend").hidden = !on;
  });
  const both = Object.values(maps);
  toggle("runway", (on) => {
    for (const m of both) m.layer("runway", on);
  });
  toggle("roads", (on) => {
    for (const m of both) m.layer("roads", on);
  });
  toggle("relief", (on) => {
    for (const m of both) m.exaggerate(on ? 5 : 1);
  });
  for (const [id, turns] of [
    ["rotate-left", -1],
    ["rotate-right", 1],
  ] as const) {
    element(id).addEventListener("click", () => {
      for (const m of both) m.rotate(turns);
    });
  }

  // On a narrow screen the open panel would hide most of the map.
  if (window.matchMedia("(max-width: 800px)").matches) {
    element("layers").removeAttribute("open");
  }
  element("figures").innerHTML = figuresHtml(figures, sources);
  element("gaps").replaceChildren(
    ...gaps.map((gap) => Object.assign(document.createElement("li"), { textContent: gap })),
  );
  element("assumptions").replaceChildren(
    ...[...reconstruction.assumptions, ...rules.assumptions].flatMap(({ item, value, why }) => [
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

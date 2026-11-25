import * as THREE from "three";
import { MapControls } from "three/addons/controls/MapControls.js";
import type { Aircraft } from "./aircraft.ts";
import { along, lengthOf, type Route, type Sites } from "./distribution.ts";
import type { Pose } from "./flightpath.ts";
import {
  type BoundingBox,
  type Grid,
  heightAt,
  runwayEnds,
  sizeMetres,
  toLocal,
  type Way,
} from "./geo.ts";
import type { Scene as IncidentScene } from "./incidents.ts";
import { WHEEL_DEPTH } from "./motions.ts";

export type Marker = Readonly<{
  id: string;
  label: string;
  lat: number;
  lon: number;
  /** Where the label sits, to keep neighbouring labels apart. Above if unset. */
  side?: "below" | "right" | undefined;
}>;

/** Camera angle above the ground that gives a true isometric projection. */
const ELEVATION = Math.atan(Math.SQRT1_2);
const DISTANCE = 60_000;
/** The runway strip is drawn this far above the terrain, in metres. */
const SURFACE_LIFT = 0.8;
/** Width of the 1992 survey's runway, in metres. */
const RUNWAY_WIDTH = 40;
/** View heights, in metres, when following the aircraft and in the close-up. */
const FOLLOW_SPAN = 900;
const CLOSE_SPAN = 33;

export const createMap = (
  host: HTMLElement,
  box: BoundingBox,
  grid: Grid,
  base: number,
  ways: readonly Way[],
  markers: readonly Marker[],
  onView: (metresPerPixel: number, northAngle: number) => void,
  options: Readonly<{ strip: boolean }> = { strip: true },
) => {
  const size = sizeMetres(box);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setClearColor(0x14110d);
  host.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const world = new THREE.Group();
  scene.add(world);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, DISTANCE * 3);

  const surface = (x: number, z: number, lift: number) =>
    new THREE.Vector3(x, heightAt(grid, box, x, z) - base + lift, z);

  // One vertex per height sample, so overlays sit exactly on the ground.
  const plane = new THREE.PlaneGeometry(size.width, size.height, grid.width - 1, grid.height - 1);
  plane.rotateX(-Math.PI / 2);
  const positions = plane.getAttribute("position");
  Array.from({ length: positions.count }, (_, i) =>
    positions.setY(i, surface(positions.getX(i), positions.getZ(i), 0).y),
  );
  const ground = new THREE.MeshBasicMaterial({ color: 0xffffff });
  world.add(new THREE.Mesh(plane, ground));

  const lines = (kinds: (kind: string) => boolean, colour: number, lift: number) => {
    const group = new THREE.Group();
    const material = new THREE.LineBasicMaterial({ color: colour });
    group.add(
      ...ways
        .filter((w) => kinds(w.kind))
        .map((way) => {
          const points = way.points.flatMap(([lon, lat], i) => {
            const end = toLocal(box, lon, lat);
            const previous = way.points[i - 1];
            if (previous === undefined) return [surface(end.x, end.z, lift)];
            const start = toLocal(box, ...previous);
            // Extra points so long segments follow the ground.
            const steps = Math.max(1, Math.ceil(Math.hypot(end.x - start.x, end.z - start.z) / 60));
            return Array.from({ length: steps }, (_, s) => {
              const t = (s + 1) / steps;
              return surface(
                start.x + (end.x - start.x) * t,
                start.z + (end.z - start.z) * t,
                lift,
              );
            });
          });
          return new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), material);
        }),
    );
    world.add(group);
    return group;
  };

  const layers = {
    roads: lines((k) => k === "road", 0xf5e6c4, 6),
    runway: lines((k) => k !== "road", 0x35e0ff, SURFACE_LIFT + 0.2),
  };
  layers.roads.visible = false;

  const [from, to] = options.strip
    ? runwayEnds(ways).map(([lon, lat]) => toLocal(box, lon, lat))
    : [];
  if (from && to) {
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    const across = {
      x: (-(to.z - from.z) / length) * (RUNWAY_WIDTH / 2),
      z: ((to.x - from.x) / length) * (RUNWAY_WIDTH / 2),
    };
    const strip = new THREE.PlaneGeometry(1, 1, Math.ceil(length / 30), 1);
    const vertices = strip.getAttribute("position");
    Array.from({ length: vertices.count }, (_, i) => {
      const t = vertices.getX(i) + 0.5;
      const side = Math.sign(vertices.getY(i));
      const at = surface(
        from.x + (to.x - from.x) * t + across.x * side,
        from.z + (to.z - from.z) * t + across.z * side,
        SURFACE_LIFT,
      );
      return vertices.setXYZ(i, at.x, at.y, at.z);
    });
    layers.runway.add(
      new THREE.Mesh(
        strip,
        new THREE.MeshBasicMaterial({
          color: 0xb59f7d,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.75,
        }),
      ),
    );
  }

  scene.add(new THREE.HemisphereLight(0xfff8ee, 0x9a866a, 2.8));
  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.position.set(-1, 2, 1);
  scene.add(sun);
  const close = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 4000);
  const distribution = new THREE.Group();
  scene.add(distribution);
  const lifted = (p: { x: number; z: number }, lift: number) => {
    const at = surface(p.x, p.z, lift);
    return at.setY(at.y * world.scale.y);
  };
  /** Dots of a fixed size on screen, drawn over the terrain. */
  const dots = (colour: number, size: number) => {
    const points = new THREE.Points(
      new THREE.BufferGeometry(),
      new THREE.PointsMaterial({
        color: colour,
        size: size * window.devicePixelRatio,
        sizeAttenuation: false,
        depthTest: false,
        transparent: true,
      }),
    );
    points.frustumCulled = false;
    points.renderOrder = size;
    distribution.add(points);
    return (at: readonly { x: number; z: number }[]) => {
      points.geometry.dispose();
      points.geometry = new THREE.BufferGeometry().setFromPoints(at.map((p) => lifted(p, 4)));
    };
  };
  const showKitchens = dots(0xff6ad5, 7);
  const showVillages = dots(0x9dff6a, 9);
  const showTrucks = dots(0xffffff, 8);
  const routeLines = new THREE.Group();
  distribution.add(routeLines);
  const routeMaterial = new THREE.LineBasicMaterial({
    color: 0xffa033,
    transparent: true,
    opacity: 0.8,
  });
  let sites: Sites | undefined;
  // Shown only if the observer wants it and the day has any distribution.
  const wanted = { observer: true, day: false };
  distribution.visible = false;
  const drawSites = () => {
    if (!sites) return;
    const routes = [sites.inbound, ...sites.kitchens, ...sites.villages];
    for (const line of routeLines.children) (line as THREE.Line).geometry.dispose();
    routeLines.clear();
    for (const route of routes) {
      const length = lengthOf(route);
      const samples = Array.from({ length: Math.ceil(length / 50) + 1 }, (_, i) =>
        lifted(along(route, i * 50), 3),
      );
      routeLines.add(
        new THREE.Line(new THREE.BufferGeometry().setFromPoints(samples), routeMaterial),
      );
    }
    const ends = (list: readonly Route[]) => list.flatMap((r) => r.at(-1) ?? []);
    showKitchens(ends(sites.kitchens));
    showVillages(ends(sites.villages));
  };
  const trouble = new THREE.Group();
  scene.add(trouble);
  const symbol = (path: (c: CanvasRenderingContext2D) => void, colour: string) => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 32, height: 32 });
    const context = canvas.getContext("2d");
    if (context) {
      path(context);
      context.fillStyle = colour;
      context.strokeStyle = "#14110d";
      context.lineWidth = 3;
      context.fill();
      context.stroke();
    }
    return new THREE.CanvasTexture(canvas);
  };
  const marks = (texture: THREE.Texture, size: number, order: number) => {
    const points = new THREE.Points(
      new THREE.BufferGeometry(),
      new THREE.PointsMaterial({
        map: texture,
        size: size * window.devicePixelRatio,
        sizeAttenuation: false,
        depthTest: false,
        transparent: true,
      }),
    );
    points.frustumCulled = false;
    points.renderOrder = order;
    trouble.add(points);
    return (at: readonly { x: number; z: number }[]) => {
      points.geometry.dispose();
      points.geometry = new THREE.BufferGeometry().setFromPoints(at.map((p) => lifted(p, 5)));
    };
  };
  const triangle = symbol((c) => {
    c.moveTo(16, 2);
    c.lineTo(30, 29);
    c.lineTo(2, 29);
    c.closePath();
  }, "#ff3b30");
  const square = (colour: string) => symbol((c) => c.rect(5, 5, 22, 22), colour);
  const showConvoy = marks(square("#ffffff"), 9, 20);
  const showTaken = marks(square("#ff8a80"), 9, 21);
  const showGunmen = marks(triangle, 13, 22);
  const area = new THREE.Line(
    new THREE.BufferGeometry(),
    new THREE.LineDashedMaterial({ color: 0xff3b30, dashSize: 90, gapSize: 60, depthTest: false }),
  );
  const fire = new THREE.LineSegments(
    new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({ color: 0xffe14d, depthTest: false }),
  );
  for (const line of [area, fire]) {
    line.frustumCulled = false;
    trouble.add(line);
  }
  const incidentView = { observer: true, present: false };
  trouble.visible = false;
  const drawScene = (incident: IncidentScene) => {
    const { centre, radius } = incident.area;
    const ring = Array.from({ length: 97 }, (_, i) => {
      const angle = (i / 96) * 2 * Math.PI;
      return lifted(
        { x: centre.x + radius * Math.cos(angle), z: centre.z + radius * Math.sin(angle) },
        4,
      );
    });
    area.geometry.dispose();
    area.geometry = new THREE.BufferGeometry().setFromPoints(ring);
    area.computeLineDistances();
    fire.geometry.dispose();
    fire.geometry = new THREE.BufferGeometry().setFromPoints(
      incident.shots.flatMap(([a, b]) => [lifted(a, 5), lifted(b, 5)]),
    );
    showConvoy(incident.trucks);
    showTaken(incident.takenTrucks);
    showGunmen(incident.gunmen);
  };
  // The only mutable view state: the loaded model, its pose and the camera mode.
  let aircraft: Aircraft | undefined;
  let pose: Pose | undefined;
  let follow: number | undefined;

  const pins = markers.map((marker) => {
    const element = document.createElement("div");
    element.className = `marker ${marker.side ?? ""}`.trim();
    element.textContent = marker.label;
    host.querySelector(".labels")?.append(element);
    const { x, z } = toLocal(box, marker.lon, marker.lat);
    return { ...marker, element, position: surface(x, z, 0) };
  });

  const controls = new MapControls(camera, renderer.domElement);
  controls.enableRotate = false;
  controls.screenSpacePanning = false;
  controls.minZoom = 0.6;
  controls.maxZoom = 60;

  const orbit = (azimuth: number) => {
    camera.position
      .set(
        Math.sin(azimuth) * Math.cos(ELEVATION),
        Math.sin(ELEVATION),
        Math.cos(azimuth) * Math.cos(ELEVATION),
      )
      .multiplyScalar(DISTANCE)
      .add(controls.target);
    camera.lookAt(controls.target);
    controls.update();
  };

  const draw = () => {
    const { clientWidth: width, clientHeight: height } = host;
    // A map that is not on screen has no size.
    if (width === 0 || height === 0) return;
    renderer.setViewport(0, 0, width, height);
    renderer.setScissorTest(false);
    renderer.render(scene, camera);
    const frame = host.querySelector<HTMLElement>(".close-up");
    if (frame) frame.hidden = !(pose && aircraft);
    if (pose && aircraft && frame) {
      // A second, close view of the aircraft inside the frame.
      const outer = host.getBoundingClientRect();
      const inner = frame.getBoundingClientRect();
      const aspect = inner.width / inner.height;
      Object.assign(close, {
        left: (-CLOSE_SPAN * aspect) / 2,
        right: (CLOSE_SPAN * aspect) / 2,
        top: CLOSE_SPAN / 2,
        bottom: -CLOSE_SPAN / 2,
      });
      close.updateProjectionMatrix();
      const target = aircraft.model.position;
      close.position.copy(camera.position).sub(controls.target).setLength(1000).add(target);
      close.lookAt(target);
      const x = inner.left - outer.left;
      const y = outer.bottom - inner.bottom;
      renderer.setViewport(x, y, inner.width, inner.height);
      renderer.setScissor(x, y, inner.width, inner.height);
      renderer.setScissorTest(true);
      // Map symbols would swamp a view this close.
      const symbols = distribution.visible;
      distribution.visible = false;
      renderer.render(scene, close);
      distribution.visible = symbols;
    }
    const covered = host.querySelector(".close-up:not([hidden])")?.getBoundingClientRect();
    pins.forEach(({ element, position }) => {
      const p = position.clone().multiply(world.scale).project(camera);
      element.style.left = `${((p.x + 1) / 2) * width}px`;
      element.style.top = `${((1 - p.y) / 2) * height}px`;
      // Labels would otherwise sit on top of the close view.
      element.style.visibility = "visible";
      const label = element.getBoundingClientRect();
      const hidden =
        covered &&
        label.right > covered.left &&
        label.left < covered.right &&
        label.bottom > covered.top &&
        label.top < covered.bottom;
      element.style.visibility = hidden ? "hidden" : "visible";
    });
    const origin = new THREE.Vector3().project(camera);
    const north = new THREE.Vector3(0, 0, -1000).project(camera);
    onView(
      (camera.right - camera.left) / camera.zoom / width,
      Math.atan2((north.x - origin.x) * width, (north.y - origin.y) * height),
    );
  };

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = host;
    if (width === 0 || height === 0) return;
    const span = Math.max(size.width, size.height) * 0.75;
    const aspect = width / height;
    Object.assign(camera, {
      left: (-span * aspect) / 2,
      right: (span * aspect) / 2,
      top: span / 2,
      bottom: -span / 2,
    });
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
    draw();
  };

  controls.addEventListener("change", draw);
  new ResizeObserver(resize).observe(host);
  orbit(Math.PI / 4);
  resize();

  const textures = new THREE.TextureLoader();

  return {
    /** Loads an image and drapes it over the terrain. */
    async imagery(url: string) {
      const texture = await textures.loadAsync(url);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
      return () => {
        ground.map = texture;
        ground.needsUpdate = true;
        draw();
      };
    },
    addAircraft(loaded: Aircraft) {
      aircraft = loaded;
      loaded.model.visible = false;
      loaded.model.rotation.order = "YZX";
      scene.add(loaded.model);
    },
    /** Places the aircraft, or hides it. `spin` is the propeller angle. */
    fly(next: Pose | undefined, spin: number) {
      pose = next;
      if (aircraft) {
        aircraft.model.visible = next !== undefined;
        if (next) {
          const ground =
            (heightAt(grid, box, next.x, next.z) - base + SURFACE_LIFT) * world.scale.y;
          aircraft.model.position.set(next.x, ground + next.agl + WHEEL_DEPTH, next.z);
          // The model's nose points along its negative x axis.
          aircraft.model.rotation.set(0, Math.PI - next.heading, -next.pitch);
          aircraft.set({ gearUp: !next.gearDown, rampOpen: next.rampOpen, spin });
          if (follow !== undefined) {
            const offset = camera.position.clone().sub(controls.target);
            controls.target.copy(aircraft.model.position);
            camera.position.copy(controls.target).add(offset);
            camera.zoom = (camera.top - camera.bottom) / FOLLOW_SPAN;
            camera.updateProjectionMatrix();
          }
        }
      }
      draw();
    },
    /** Keeps the main view on the aircraft; switching off restores the zoom. */
    follow(on: boolean) {
      if (on) follow = camera.zoom;
      else if (follow !== undefined) {
        camera.zoom = follow;
        follow = undefined;
        camera.updateProjectionMatrix();
        draw();
      }
    },
    addSites(placed: Sites) {
      sites = placed;
      drawSites();
    },
    trucks(at: readonly { x: number; z: number }[], active: boolean) {
      showTrucks(at);
      wanted.day = active;
      distribution.visible = wanted.observer && wanted.day;
    },
    showDistribution(visible: boolean) {
      wanted.observer = visible;
      distribution.visible = wanted.observer && wanted.day;
      draw();
    },
    /** Draws an armed incident, or clears it. */
    incident(next: IncidentScene | undefined) {
      incidentView.present = next !== undefined;
      trouble.visible = incidentView.observer && incidentView.present;
      if (next) drawScene(next);
    },
    showIncidents(visible: boolean) {
      incidentView.observer = visible;
      trouble.visible = visible && incidentView.present;
      draw();
    },
    layer(name: keyof typeof layers, visible: boolean) {
      layers[name].visible = visible;
      draw();
    },
    exaggerate(factor: number) {
      world.scale.y = factor;
      drawSites();
      draw();
    },
    rotate(quarterTurns: number) {
      orbit(controls.getAzimuthalAngle() + quarterTurns * (Math.PI / 2));
    },
    /** Shows only the markers named. */
    show(ids: readonly string[]) {
      for (const p of pins) p.element.hidden = !ids.includes(p.id);
      draw();
    },
    /** Centres on a marker at a view height in metres, or shows the whole area. */
    focus(id: string | undefined, span: number) {
      const pin = pins.find((p) => p.id === id);
      const offset = camera.position.clone().sub(controls.target);
      controls.target.set(0, 0, 0);
      if (pin) controls.target.copy(pin.position);
      camera.position.copy(controls.target).add(offset);
      camera.zoom = pin ? (camera.top - camera.bottom) / span : 1;
      camera.updateProjectionMatrix();
      controls.update();
      draw();
    },
    redraw() {
      resize();
    },
    highlight(id: string) {
      for (const p of pins) p.element.classList.toggle("active", p.id === id);
    },
  };
};

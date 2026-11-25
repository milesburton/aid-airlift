import * as THREE from "three";
import { MapControls } from "three/addons/controls/MapControls.js";
import { type BoundingBox, type Grid, heightAt, sizeMetres, toLocal } from "./geo.ts";

export type Way = Readonly<{ kind: string; points: readonly (readonly [number, number])[] }>;
export type Marker = Readonly<{ id: string; label: string; lat: number; lon: number }>;

/** Camera angle above the ground that gives a true isometric projection. */
const ELEVATION = Math.atan(Math.SQRT1_2);
const DISTANCE = 60_000;

export const createMap = (
  host: HTMLElement,
  box: BoundingBox,
  grid: Grid,
  base: number,
  ways: readonly Way[],
  markers: readonly Marker[],
  onView: (metresPerPixel: number, northAngle: number) => void,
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

  const plane = new THREE.PlaneGeometry(size.width, size.height, 352, 332);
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
    runway: lines((k) => k !== "road", 0x35e0ff, 8),
  };
  layers.roads.visible = false;

  const pins = markers.map((marker) => {
    const element = document.createElement("div");
    element.className = "marker";
    element.textContent = marker.label;
    host.querySelector("#labels")?.append(element);
    const { x, z } = toLocal(box, marker.lon, marker.lat);
    return { ...marker, element, position: surface(x, z, 0) };
  });

  const controls = new MapControls(camera, renderer.domElement);
  controls.enableRotate = false;
  controls.screenSpacePanning = false;
  controls.minZoom = 0.6;
  controls.maxZoom = 12;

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
    renderer.render(scene, camera);
    pins.forEach(({ element, position }) => {
      const p = position.clone().multiply(world.scale).project(camera);
      element.style.left = `${((p.x + 1) / 2) * width}px`;
      element.style.top = `${((1 - p.y) / 2) * height}px`;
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
    layer(name: keyof typeof layers, visible: boolean) {
      layers[name].visible = visible;
      draw();
    },
    exaggerate(factor: number) {
      world.scale.y = factor;
      draw();
    },
    rotate(quarterTurns: number) {
      orbit(controls.getAzimuthalAngle() + quarterTurns * (Math.PI / 2));
    },
    highlight(id: string) {
      for (const p of pins) p.element.classList.toggle("active", p.id === id);
    },
  };
};

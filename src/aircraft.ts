import * as THREE from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { type AcObject, type Model, parseAc3d, triangles } from "./ac3d.ts";
import { ENGINES, MOTIONS, type Motion } from "./motions.ts";

/** Which parts of a model to leave out, and which are windows. */
type Parts = Readonly<{ hidden: RegExp; glass: RegExp }>;

const C130: Parts = {
  // FlightGear's alternative lighting, mid-speed blur and stationary blades.
  hidden: /^(HDR|propblur|pal[1-4]$)/,
  glass: /^(vitres|hublot)/,
};
const UH60: Parts = {
  // Also optional fittings: hoist, nose radar, refuelling probe, weapon wings.
  hidden: /^(HDR|prop(blur|disc)|grue|trougrue|crochet|noze|probe|wings)/,
  glass: /^(vitre|glace|window)/,
};

const meshes = (
  object: AcObject,
  model: Model,
  texture: THREE.Texture,
  parts: Parts,
): THREE.Group => {
  const group = new THREE.Group();
  group.name = object.name;
  group.position.set(...object.location);
  model.materials.forEach((material, index) => {
    const { positions, uvs } = triangles(object, index);
    if (positions.length === 0 || parts.hidden.test(object.name)) return;
    const flat = new THREE.BufferGeometry();
    flat.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    flat.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    const geometry = toCreasedNormals(flat, THREE.MathUtils.degToRad(object.crease));
    const glass = parts.glass.test(object.name);
    const disc = object.name === "propdisc";
    group.add(
      new THREE.Mesh(
        geometry,
        new THREE.MeshStandardMaterial({
          // Windows are drawn dark: the cockpit interior is not loaded.
          ...(glass ? { color: 0x17222c } : { map: texture }),
          roughness: glass ? 0.2 : 0.75,
          metalness: 0.1,
          side: THREE.DoubleSide,
          transparent: disc || (!glass && material.transparency > 0),
          opacity: disc ? 0.45 : 1,
          depthWrite: !disc,
        }),
      ),
    );
  });
  for (const child of object.children) group.add(meshes(child, model, texture, parts));
  return group;
};

const apply = (part: THREE.Object3D, motion: Motion, base: THREE.Vector3, on: boolean) => {
  const turn = new THREE.Quaternion();
  const position = base.clone();
  if (on && motion.turn) {
    turn.setFromAxisAngle(
      new THREE.Vector3(...motion.turn.axis),
      THREE.MathUtils.degToRad(motion.turn.degrees),
    );
    const centre = new THREE.Vector3(...motion.turn.centre);
    position.sub(centre).applyQuaternion(turn).add(centre);
  }
  if (on && motion.shift) position.add(new THREE.Vector3(...motion.shift));
  part.quaternion.copy(turn);
  part.position.copy(position);
};

/** Reads model files from one folder. */
const filesIn = (folder: string) => {
  const text = async (name: string) => {
    const response = await fetch(`${folder}${name}`);
    if (!response.ok) throw new Error(`Could not load ${name}: HTTP ${response.status}`);
    return new TextDecoder("latin1").decode(await response.arrayBuffer());
  };
  const loader = new THREE.TextureLoader();
  const image = async (name: string) => {
    const texture = await loader.loadAsync(`${folder}${name}`);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  };
  return { text, image };
};

/** Loads the C-130 and returns it with controls for its moving parts. */
export const loadAircraft = async (folder: string) => {
  const { text, image } = filesIn(folder);
  const [body, propeller, skin, blades] = await Promise.all([
    text("c130.ac"),
    text("propeller.ac"),
    image("texture.png"),
    image("propeller.png"),
  ]);

  const bodyModel = parseAc3d(body);
  const airframe = meshes(bodyModel.root, bodyModel, skin, C130);
  const propellerModel = parseAc3d(propeller);
  const propellers = ENGINES.map((hub) => {
    const assembly = meshes(propellerModel.root, propellerModel, blades, C130);
    assembly.position.set(...hub);
    return assembly;
  });

  const model = new THREE.Group();
  model.add(airframe, ...propellers);

  const moving = MOTIONS.flatMap((motion) =>
    motion.parts.flatMap((name) => {
      const part = airframe.getObjectByName(name);
      return part ? [{ part, motion, base: part.position.clone() }] : [];
    }),
  );

  return {
    model,
    set(state: Readonly<{ gearUp: boolean; rampOpen: boolean; spin: number }>) {
      for (const { part, motion, base } of moving) apply(part, motion, base, state[motion.when]);
      for (const propellerGroup of propellers) propellerGroup.rotation.x = state.spin;
    },
  };
};

export type Aircraft = Awaited<ReturnType<typeof loadAircraft>>;

/** Height of the Black Hawk's origin above the ground when on its wheels. */
export const HELICOPTER_DEPTH = 2.32;

/**
 * Loads the Black Hawk once and returns a maker of copies, each with its own
 * turning rotors. Mounting angles come from the model's FlightGear files.
 */
export const loadHelicopter = async (folder: string) => {
  const { text, image } = filesIn(folder);
  const [files, textures] = await Promise.all([
    Promise.all(
      ["uh60", "mainrotor", "mainblade", "tailrotor", "tailblade"].map((name) =>
        text(`${name}.ac`),
      ),
    ),
    Promise.all(["texture.png", "mainrotor.png", "tailrotor.png"].map(image)),
  ]);
  const [body = "", mainHub = "", mainBlade = "", tailHub = "", tailBlade = ""] = files;
  const [skin, mainSkin, tailSkin] = textures;
  if (!skin || !mainSkin || !tailSkin) throw new Error("Helicopter textures are missing");
  const build = (source: string, texture: THREE.Texture) => {
    const model = parseAc3d(source);
    return meshes(model.root, model, texture, UH60);
  };
  const airframe = build(body, skin);
  const rotor = (hub: THREE.Group, blade: THREE.Group) => {
    const turning = new THREE.Group();
    turning.name = "turning";
    turning.add(hub);
    for (const quarter of [0, 1, 2, 3]) {
      const copy = blade.clone();
      copy.rotation.y = quarter * (Math.PI / 2);
      turning.add(copy);
    }
    return turning;
  };
  const mount = (turning: THREE.Group, name: string, at: THREE.Vector3Tuple) => {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(...at);
    group.add(turning);
    return group;
  };
  const main = mount(
    rotor(build(mainHub, mainSkin), build(mainBlade, mainSkin)),
    "main",
    [-3.047, 1.287, 0],
  );
  main.rotation.z = THREE.MathUtils.degToRad(3);
  const tail = mount(
    rotor(build(tailHub, tailSkin), build(tailBlade, tailSkin)),
    "tail",
    [6.772, 1.535, -0.379],
  );
  tail.rotation.x = THREE.MathUtils.degToRad(-69);
  const original = new THREE.Group();
  original.add(airframe, main, tail);

  return () => {
    const model = original.clone();
    const turning = ["main", "tail"].flatMap(
      (name) => model.getObjectByName(name)?.getObjectByName("turning") ?? [],
    );
    return {
      model,
      spin(angle: number) {
        for (const rotorGroup of turning) rotorGroup.rotation.y = angle;
      },
    };
  };
};

export type HelicopterModel = ReturnType<Awaited<ReturnType<typeof loadHelicopter>>>;

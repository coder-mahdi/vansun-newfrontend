/**
 * Procedural jewelry models (three.js). Used for the interactive viewer and
 * for rendering 360° thumbnail frames when no CMS photos/.glb exist yet.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { GemColor, JewelryModelKind, MetalFinish } from "@/types/shop";

export type JewelryLook = {
  kind: JewelryModelKind;
  metal: MetalFinish;
  gem: GemColor;
};

const METAL: Record<MetalFinish, { color: string; roughness: number }> = {
  titanium: { color: "#dfe3e8", roughness: 0.14 },
  gold: { color: "#f0c46a", roughness: 0.16 },
  "rose-gold": { color: "#eeab95", roughness: 0.16 },
  black: { color: "#2a2826", roughness: 0.28 },
};

const GEM: Record<Exclude<GemColor, "none">, { color: string; iridescence: number }> = {
  clear: { color: "#eef3ff", iridescence: 0.35 },
  opal: { color: "#9fd8f5", iridescence: 1 },
  emerald: { color: "#2fb47a", iridescence: 0.1 },
  ruby: { color: "#e0294f", iridescence: 0.1 },
  sapphire: { color: "#3a5ee0", iridescence: 0.1 },
};

export function createMetalMaterial(metal: MetalFinish) {
  // values added later in WP (Products → Attributes) have no 3D look yet: fall back instead of crashing
  const spec = METAL[metal] ?? METAL.titanium;
  return new THREE.MeshPhysicalMaterial({
    color: spec.color,
    metalness: 1,
    roughness: spec.roughness,
    clearcoat: 0.6,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.25,
  });
}

export function createGemMaterial(gem: GemColor) {
  const spec = gem === "none" ? GEM.clear : (GEM[gem] ?? GEM.clear);
  return new THREE.MeshPhysicalMaterial({
    color: spec.color,
    // low transmission: fully transparent stones vanish on light/transparent backgrounds
    metalness: 0.15,
    roughness: 0.02,
    transmission: 0.35,
    thickness: 0.6,
    ior: 2.2,
    clearcoat: 1,
    iridescence: spec.iridescence,
    iridescenceIOR: 1.4,
    specularIntensity: 1,
    envMapIntensity: 2.2,
    flatShading: true,
  });
}

function tag<T extends THREE.Mesh>(mesh: T, part: "metal" | "gem"): T {
  mesh.userData.part = part;
  return mesh;
}

/** Faceted brilliant: pavilion cone + crown frustum. Table faces +Z. */
function brilliant(radius: number): THREE.Group {
  const g = new THREE.Group();
  const pavilion = new THREE.Mesh(new THREE.ConeGeometry(radius, radius * 0.9, 16, 1));
  // cone apex (+Y) rotated to point back (-Z); base sits at z=0
  pavilion.rotation.x = -Math.PI / 2;
  pavilion.position.z = -radius * 0.45;
  const crown = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.58, radius, radius * 0.32, 16, 1)
  );
  crown.rotation.x = Math.PI / 2;
  crown.position.z = radius * 0.16;
  g.add(tag(pavilion, "gem"), tag(crown, "gem"));
  return g;
}

/** Gem + 4 prongs + small cup. Table faces +Z. */
function prongSetting(radius: number, withGem: boolean): THREE.Group {
  const g = new THREE.Group();
  if (withGem) g.add(brilliant(radius));
  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.75, radius * 0.45, radius * 0.6, 24, 1, true)
  );
  cup.rotation.x = Math.PI / 2;
  cup.position.z = -radius * 0.45;
  g.add(tag(cup, "metal"));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const prong = new THREE.Mesh(
      new THREE.CapsuleGeometry(radius * 0.09, radius * 0.75, 4, 8)
    );
    prong.position.set(Math.cos(a) * radius * 0.92, Math.sin(a) * radius * 0.92, -radius * 0.05);
    prong.rotation.x = Math.PI / 2;
    g.add(tag(prong, "metal"));
  }
  if (!withGem) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.85, 32, 24));
    g.add(tag(ball, "metal"));
  }
  return g;
}

/** Smooth bezel around a gem. Table faces +Z. */
function bezelSetting(radius: number, withGem: boolean): THREE.Group {
  const g = new THREE.Group();
  if (withGem) g.add(brilliant(radius * 0.85));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.9, radius * 0.16, 16, 48));
  rim.position.z = radius * 0.02;
  const back = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.02, radius * 0.8, radius * 0.5, 40));
  back.rotation.x = Math.PI / 2;
  back.position.z = -radius * 0.3;
  g.add(tag(rim, "metal"), tag(back, "metal"));
  if (!withGem) {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 0.9, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2)
    );
    dome.rotation.x = Math.PI / 2;
    g.add(tag(dome, "metal"));
  }
  return g;
}

function buildRing(gem: GemColor, tube: number): THREE.Group {
  const g = new THREE.Group();
  const band = new THREE.Mesh(new THREE.TorusGeometry(1, tube, 48, 180));
  g.add(tag(band, "metal"));
  if (gem !== "none") {
    const set = prongSetting(0.24, true);
    // sit on top of the band, table facing up/out (+Y)
    set.rotation.x = -Math.PI / 2;
    set.position.y = 1 + tube + 0.08;
    g.add(set);
  }
  g.rotation.x = -0.25;
  return g;
}

function buildClicker(gem: GemColor): THREE.Group {
  const g = new THREE.Group();
  const band = new THREE.Mesh(new THREE.TorusGeometry(1, 0.11, 40, 180));
  g.add(tag(band, "metal"));
  // thick decorative front segment along the bottom arc
  const start = Math.PI * 1.12;
  const arc = Math.PI * 0.76;
  const seg = new THREE.Mesh(new THREE.TorusGeometry(1, 0.2, 32, 90, arc));
  seg.rotation.z = start;
  g.add(tag(seg, "metal"));
  // hinge
  const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.34, 24));
  hinge.rotation.x = Math.PI / 2;
  hinge.position.set(Math.cos(start), Math.sin(start), 0);
  g.add(tag(hinge, "metal"));
  if (gem !== "none") {
    const count = 7;
    for (let i = 0; i < count; i++) {
      const a = start + arc * ((i + 0.5) / count);
      const stone = brilliant(0.09);
      stone.position.set(Math.cos(a), Math.sin(a), 0.17);
      g.add(stone);
    }
  }
  return g;
}

function buildStud(gem: GemColor): THREE.Group {
  const g = new THREE.Group();
  const set = prongSetting(0.62, gem !== "none");
  g.add(set);
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.7, 20));
  pin.rotation.x = Math.PI / 2;
  pin.position.z = -1.15;
  g.add(tag(pin, "metal"));
  g.rotation.y = -0.35;
  g.rotation.x = 0.2;
  return g;
}

function buildLabret(gem: GemColor): THREE.Group {
  const g = new THREE.Group();
  const top = bezelSetting(0.48, gem !== "none");
  g.add(top);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.5, 20));
  post.rotation.x = Math.PI / 2;
  post.position.z = -0.95;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.1, 48));
  disc.rotation.x = Math.PI / 2;
  disc.position.z = -1.72;
  g.add(tag(post, "metal"), tag(disc, "metal"));
  g.rotation.y = -0.85;
  g.rotation.x = 0.2;
  return g;
}

function buildBarbell(gem: GemColor): THREE.Group {
  const g = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.6, 24));
  bar.rotation.z = Math.PI / 2;
  g.add(tag(bar, "metal"));
  for (const side of [-1, 1]) {
    if (gem === "none") {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.3, 48, 32));
      ball.position.x = side * 1.38;
      g.add(tag(ball, "metal"));
    } else {
      const end = bezelSetting(0.32, true);
      end.position.x = side * 1.38;
      end.rotation.y = side * (Math.PI / 2);
      g.add(end);
    }
  }
  g.rotation.set(0.5, -0.4, 0.2);
  return g;
}

export function buildJewelry(look: JewelryLook): THREE.Group {
  let inner: THREE.Group;
  switch (look.kind) {
    case "ring":
      inner = buildRing(look.gem, 0.12);
      break;
    case "hoop":
      inner = buildRing("none", 0.065);
      break;
    case "clicker":
      inner = buildClicker(look.gem);
      break;
    case "stud":
      inner = buildStud(look.gem);
      break;
    case "labret":
      inner = buildLabret(look.gem);
      break;
    case "barbell":
      inner = buildBarbell(look.gem);
      break;
  }
  const root = new THREE.Group();
  root.add(inner);
  applyFinish(root, look.metal, look.gem);
  // center + normalize size so every model frames the same
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3()).length();
  const center = box.getCenter(new THREE.Vector3());
  inner.position.sub(center);
  root.scale.setScalar(3 / size);
  return root;
}

/** Swap metal / gem materials in place (used by variant pickers). */
export function applyFinish(root: THREE.Object3D, metal: MetalFinish, gem: GemColor) {
  const metalMat = createMetalMaterial(metal);
  const gemMat = createGemMaterial(gem);
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const old = mesh.material as THREE.Material | undefined;
    if (mesh.userData.part === "gem") mesh.material = gemMat;
    else mesh.material = metalMat;
    if (old && old !== metalMat && old !== gemMat) old.dispose();
  });
}

export function disposeObject(root: THREE.Object3D) {
  const mats = new Set<THREE.Material>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    const mat = mesh.material;
    if (Array.isArray(mat)) mat.forEach((m) => mats.add(m));
    else if (mat) mats.add(mat);
  });
  mats.forEach((m) => m.dispose());
}

export function createStudioScene(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.035).texture;
  scene.environment = env;
  pmrem.dispose();
  const key = new THREE.DirectionalLight("#fff6e5", 2.2);
  key.position.set(3, 4, 5);
  const rim = new THREE.DirectionalLight("#cfe2ff", 1.4);
  rim.position.set(-4, -1, -3);
  scene.add(key, rim);
  return { scene, env };
}

export function configureRenderer(renderer: THREE.WebGLRenderer) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);
}

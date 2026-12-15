/**
 * Procedural jewelry models (three.js). Used for the interactive viewer and
 * for rendering 360° thumbnail frames when no CMS photos/.glb exist yet.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { GemColor, JewelryModelKind, JewelryTop, MetalFinish, RingStyle } from "@/types/shop";

/** Per-product design (from the product's `look`). Absent = generic model for `kind`. */
export type JewelryDesign = {
  top?: JewelryTop;
  gemCount?: number;
  ringStyle?: RingStyle;
  curved?: boolean;
  /** Supplied model data drawn instead (`supplied-model.ts`); `buildJewelry` is then only the fallback. */
  modelUrl?: string | null;
};

export type JewelryLook = JewelryDesign & {
  kind: JewelryModelKind;
  metal: MetalFinish;
  gem: GemColor;
};

/** Everything that changes geometry (metal / stone colour only swap materials). */
export function designKey(d: JewelryDesign | null | undefined) {
  if (!d) return "-";
  return `${d.top ?? ""}|${d.gemCount ?? ""}|${d.ringStyle ?? ""}|${d.curved ? 1 : 0}|${d.modelUrl ?? ""}`;
}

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
  const inner = hasDesign(look) ? buildDesigned(look) : buildGeneric(look);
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

function hasDesign(look: JewelryLook) {
  return look.top !== undefined || look.ringStyle !== undefined || look.gemCount !== undefined || look.curved !== undefined;
}

/** Category-only models (no product `look`): unchanged behaviour. */
function buildGeneric(look: JewelryLook): THREE.Group {
  switch (look.kind) {
    case "ring":
      return buildRing(look.gem, 0.12);
    case "hoop":
      return buildRing("none", 0.065);
    case "clicker":
      return buildClicker(look.gem);
    case "stud":
      return buildStud(look.gem);
    case "labret":
      return buildLabret(look.gem);
    case "barbell":
      return buildBarbell(look.gem);
  }
}

// ─── Designed models (product `look`) ─────────────────────────────────────────

function buildDesigned(look: JewelryLook): THREE.Group {
  const top = look.top ?? "none";
  const count = Math.max(0, Math.min(30, Math.round(look.gemCount ?? 1)));
  // gem colour "none" or 0 stones → all-metal piece
  const stones = look.gem !== "none" && count > 0 ? count : 0;
  switch (look.kind) {
    case "ring":
    case "hoop":
    case "clicker":
      return buildStyledRing(look.kind, look.ringStyle ?? "plain", look.gem, stones, top);
    case "stud":
      return buildDesignedStud(top, look.gem, stones);
    case "labret":
      return buildDesignedLabret(top, look.gem, stones);
    case "barbell":
      return buildDesignedBarbell(top, look.gem, stones, !!look.curved);
  }
}

const Z = new THREE.Vector3(0, 0, 1);

function metalMesh(geo: THREE.BufferGeometry) {
  return tag(new THREE.Mesh(geo), "metal");
}

/** Extruded flat shape, front face at z≈0, bevelled edges. */
function extrudeMetal(shape: THREE.Shape, depth: number, bevel = depth * 0.45): THREE.Mesh {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.8,
    bevelSegments: 3,
    curveSegments: 20,
  });
  geo.translate(0, 0, -depth);
  return metalMesh(geo);
}

/** Cylinder between two points (wire, legs of a V…). */
function rod(a: THREE.Vector3, b: THREE.Vector3, r: number): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const m = metalMesh(new THREE.CylinderGeometry(r, r, dir.length(), 16));
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}

/** Marquise (navette) stone, long axis +Y, table +Z, with a thin metal rim behind. */
function marquise(len: number, width: number, withGem: boolean): THREE.Group {
  const g = new THREE.Group();
  const lens = (l: number, w: number) => {
    const s = new THREE.Shape();
    s.moveTo(0, -l / 2);
    s.quadraticCurveTo(w, 0, 0, l / 2);
    s.quadraticCurveTo(-w, 0, 0, -l / 2);
    return s;
  };
  const back = extrudeMetal(lens(len * 1.12, width * 1.2), len * 0.08, len * 0.03);
  back.position.z = -len * 0.06;
  g.add(back);
  if (withGem) {
    const geo = new THREE.ExtrudeGeometry(lens(len, width), {
      depth: len * 0.05,
      bevelEnabled: true,
      bevelThickness: len * 0.09,
      bevelSize: width * 0.08,
      bevelSegments: 1,
      curveSegments: 6,
    });
    g.add(tag(new THREE.Mesh(geo), "gem"));
  } else {
    const dome = extrudeMetal(lens(len, width), len * 0.05, len * 0.08);
    dome.position.z = len * 0.06;
    g.add(dome);
  }
  return g;
}

/** Small stone (or metal bead when no stone) facing +Z, used for pavé / clusters. */
function smallStone(r: number, withGem: boolean): THREE.Object3D {
  if (withGem) return brilliant(r);
  return metalMesh(new THREE.SphereGeometry(r * 0.8, 16, 12));
}

/** Point on the heart curve, t∈[0,2π), roughly unit-sized, centred. */
function heartPoint(t: number, scale: number) {
  const x = 16 * Math.pow(Math.sin(t), 3);
  const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
  return new THREE.Vector2((x / 17) * scale, ((y + 2.5) / 17) * scale);
}

function buildHeartTop(r: number, stones: number): THREE.Group {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  const N = 64;
  for (let i = 0; i <= N; i++) {
    const p = heartPoint((i / N) * Math.PI * 2, r);
    if (i === 0) shape.moveTo(p.x, p.y);
    else shape.lineTo(p.x, p.y);
  }
  g.add(extrudeMetal(shape, r * 0.22));
  if (stones === 1) {
    const s = brilliant(r * 0.34);
    s.position.z = r * 0.1;
    g.add(s);
  } else if (stones > 1) {
    // pavé along the inside of the outline
    const sr = Math.min(r * 0.15, (r * 4.2) / stones / 2);
    for (let i = 0; i < stones; i++) {
      const p = heartPoint((i / stones) * Math.PI * 2, r * 0.7);
      const s = brilliant(sr);
      s.position.set(p.x, p.y, r * 0.1);
      g.add(s);
    }
  }
  return g;
}

function buildStarTop(r: number, stones: number): THREE.Group {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI / 2 + (i / 10) * Math.PI * 2;
    const rad = i % 2 === 0 ? r : r * 0.46;
    if (i === 0) shape.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else shape.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  g.add(extrudeMetal(shape, r * 0.2, r * 0.08));
  if (stones > 0) {
    const centre = brilliant(r * (stones === 1 ? 0.3 : 0.22));
    centre.position.z = r * 0.08;
    g.add(centre);
    // one stone per point, up to 5
    for (let i = 0; i < Math.min(5, stones - 1); i++) {
      const a = Math.PI / 2 + (i / 5) * Math.PI * 2;
      const s = brilliant(r * 0.1);
      s.position.set(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.06);
      g.add(s);
    }
  }
  return g;
}

function buildMoonTop(r: number, stones: number): THREE.Group {
  const g = new THREE.Group();
  // crescent = outer circle (0,0,R) minus inner circle (d,0,ri), traced along both arcs
  const R = r;
  const d = r * 0.5;
  const ri = r * 0.84;
  const ix = (R * R - ri * ri + d * d) / (2 * d);
  const iy = Math.sqrt(Math.max(0, R * R - ix * ix));
  const a1 = Math.atan2(iy, ix);
  const b1 = Math.atan2(iy, ix - d);
  const shape = new THREE.Shape();
  shape.absarc(0, 0, R, a1, Math.PI * 2 - a1, false);
  shape.absarc(d, 0, ri, Math.PI * 2 - b1, b1, true);
  g.add(extrudeMetal(shape, r * 0.2, r * 0.07));
  if (stones > 0) {
    const n = Math.min(stones, 9);
    const from = a1 + 0.75;
    const to = Math.PI * 2 - a1 - 0.75;
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? Math.PI : from + ((to - from) * i) / (n - 1);
      // stones shrink toward the horns
      const thick = 1 - Math.abs(t - Math.PI) / (Math.PI - a1);
      const s = brilliant(r * (0.07 + 0.08 * thick));
      s.position.set(Math.cos(t) * R * 0.8, Math.sin(t) * R * 0.8, r * 0.07);
      g.add(s);
    }
  }
  g.rotation.z = -0.5;
  return g;
}

function buildFlowerTop(r: number, gem: GemColor, stones: number): THREE.Group {
  const g = new THREE.Group();
  const withGem = stones > 0 && gem !== "none";
  const plate = metalMesh(new THREE.CylinderGeometry(r * 0.5, r * 0.4, r * 0.12, 32));
  plate.rotation.x = Math.PI / 2;
  plate.position.z = -r * 0.12;
  g.add(plate);
  for (let i = 0; i < 5; i++) {
    const a = Math.PI / 2 + (i / 5) * Math.PI * 2;
    const petal = marquise(r * 0.62, r * 0.3, withGem);
    petal.position.set(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, 0);
    petal.rotation.z = a - Math.PI / 2;
    g.add(petal);
  }
  const centre = withGem ? prongSetting(r * 0.24, true) : metalMesh(new THREE.SphereGeometry(r * 0.2, 20, 16));
  centre.position.z = r * 0.08;
  g.add(centre);
  return g;
}

function buildClusterTop(r: number, stones: number): THREE.Group {
  const g = new THREE.Group();
  const n = Math.max(3, Math.min(stones || 5, 15));
  const plate = metalMesh(new THREE.CylinderGeometry(r * 0.8, r * 0.68, r * 0.14, 32));
  plate.rotation.x = Math.PI / 2;
  plate.position.z = -r * 0.16;
  g.add(plate);
  // golden-angle spiral, big stones in the middle
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : Math.sqrt((i + 0.5) / n);
    const a = i * 2.39996;
    const size = r * (0.32 - 0.17 * t) * Math.min(1, 2.6 / Math.sqrt(n));
    const set = prongSetting(size, stones > 0);
    set.position.set(Math.cos(a) * t * r * 0.62, Math.sin(a) * t * r * 0.62, size * 0.3);
    g.add(set);
  }
  return g;
}

/** 3–5 marquise stones fanned upward from a small round stone. */
function buildMarquiseFan(r: number, gem: GemColor, stones: number): THREE.Group {
  const g = new THREE.Group();
  const withGem = stones > 0 && gem !== "none";
  const n = Math.max(3, Math.min(5, stones || 3));
  const spread = n === 3 ? 0.62 : 0.5;
  for (let i = 0; i < n; i++) {
    const a = (i - (n - 1) / 2) * spread;
    const len = r * (i === (n - 1) / 2 ? 1.05 : 0.85);
    const m = marquise(len, len * 0.36, withGem);
    m.rotation.z = a;
    m.position.set(-Math.sin(a) * (len / 2 + r * 0.1), Math.cos(a) * (len / 2 + r * 0.1) - r * 0.35, 0);
    g.add(m);
  }
  const base = withGem ? bezelSetting(r * 0.2, true) : metalMesh(new THREE.SphereGeometry(r * 0.17, 20, 16));
  base.position.set(0, -r * 0.35, r * 0.04);
  g.add(base);
  return g;
}

/** Curved row of marquise stones that climb up the ear, shrinking toward the tip. */
function buildLeafClimber(r: number, gem: GemColor, stones: number): THREE.Group {
  const g = new THREE.Group();
  const withGem = stones > 0 && gem !== "none";
  const n = Math.max(3, Math.min(12, stones || 5));
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-r * 0.3, -r * 0.9, 0),
    new THREE.Vector3(r * 0.75, -r * 0.1, 0),
    new THREE.Vector3(r * 0.1, r * 1.1, 0)
  );
  g.add(metalMesh(new THREE.TubeGeometry(curve, 32, r * 0.035, 8, false)));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const p = curve.getPoint(t);
    const tan = curve.getTangent(t);
    const len = r * (0.5 - 0.25 * t) * Math.min(1, 5 / n);
    const leaf = marquise(len, len * 0.38, withGem);
    // alternate leaves left / right of the stem
    const side = i % 2 === 0 ? 1 : -1;
    const ang = Math.atan2(tan.y, tan.x) - Math.PI / 2 + side * 0.55;
    leaf.rotation.z = ang;
    leaf.position.set(p.x - Math.sin(ang) * len * 0.45, p.y + Math.cos(ang) * len * 0.45, len * 0.05);
    g.add(leaf);
  }
  return g;
}

function buildSpike(r: number): THREE.Group {
  const g = new THREE.Group();
  const cone = metalMesh(new THREE.ConeGeometry(r * 0.5, r * 1.3, 32));
  cone.rotation.x = Math.PI / 2;
  cone.position.z = r * 0.55;
  const base = metalMesh(new THREE.CylinderGeometry(r * 0.52, r * 0.52, r * 0.16, 32));
  base.rotation.x = Math.PI / 2;
  base.position.z = -r * 0.16;
  g.add(cone, base);
  return g;
}

function buildDisc(r: number, gem: GemColor, stones: number): THREE.Group {
  const g = new THREE.Group();
  const disc = metalMesh(new THREE.CylinderGeometry(r * 0.75, r * 0.75, r * 0.18, 48));
  disc.rotation.x = Math.PI / 2;
  disc.position.z = -r * 0.09;
  g.add(disc);
  if (stones > 0 && gem !== "none") {
    const s = bezelSetting(r * 0.32, true);
    s.position.z = r * 0.08;
    g.add(s);
  }
  return g;
}

function buildBall(r: number): THREE.Group {
  const g = new THREE.Group();
  const ball = metalMesh(new THREE.SphereGeometry(r * 0.62, 40, 28));
  g.add(ball);
  return g;
}

/**
 * Decorative top facing +Z, ~`r` radius, back at z≈-0.2r. Shared by labret / stud tops,
 * barbell ends and ring charms. `bezel`: how the plain "gem" top is set.
 */
function buildTop(top: JewelryTop, r: number, gem: GemColor, stones: number, bezel = true): THREE.Group {
  switch (top) {
    case "none":
      return new THREE.Group();
    case "ball":
      return buildBall(r);
    case "disc":
      return buildDisc(r, gem, stones);
    case "gem":
      return bezel ? bezelSetting(r, stones > 0) : prongSetting(r, stones > 0);
    case "heart":
      return buildHeartTop(r * 1.1, stones);
    case "star":
      return buildStarTop(r * 1.15, stones);
    case "moon":
      return buildMoonTop(r, stones);
    case "flower":
      return buildFlowerTop(r * 1.05, gem, stones);
    case "cluster":
      return buildClusterTop(r, stones);
    case "marquise_fan":
      return buildMarquiseFan(r, gem, stones);
    case "leaf_climber":
      return buildLeafClimber(r, gem, stones);
    case "spike":
      return buildSpike(r);
  }
}

/** Shaped tops read best larger and turned toward the camera. */
const SHAPED_TOPS: readonly JewelryTop[] = ["heart", "star", "moon", "flower", "cluster", "marquise_fan", "leaf_climber"];

function buildDesignedLabret(top: JewelryTop, gem: GemColor, stones: number): THREE.Group {
  const g = new THREE.Group();
  const shaped = SHAPED_TOPS.includes(top);
  g.add(buildTop(top === "none" ? "ball" : top, shaped ? 0.7 : 0.48, gem, stones));
  const post = metalMesh(new THREE.CylinderGeometry(0.08, 0.08, 1.5, 20));
  post.rotation.x = Math.PI / 2;
  post.position.z = -0.95;
  const disc = metalMesh(new THREE.CylinderGeometry(0.62, 0.62, 0.1, 48));
  disc.rotation.x = Math.PI / 2;
  disc.position.z = -1.72;
  g.add(post, disc);
  g.rotation.y = shaped ? -0.5 : -0.85;
  g.rotation.x = 0.2;
  return g;
}

/** Earring back: centre tube + two curled wings, facing the stone (+Z). */
function butterflyBack(): THREE.Group {
  const g = new THREE.Group();
  const tube = metalMesh(new THREE.CylinderGeometry(0.11, 0.11, 0.26, 20));
  tube.rotation.x = Math.PI / 2;
  g.add(tube);
  for (const side of [-1, 1]) {
    const wing = metalMesh(new THREE.TorusGeometry(0.2, 0.06, 12, 32, Math.PI * 1.3));
    // curl lies in the XZ plane, opening toward the stone
    wing.rotation.x = Math.PI / 2;
    wing.rotation.y = side < 0 ? Math.PI * 0.85 : -Math.PI * 0.15;
    wing.position.set(side * 0.22, 0, -0.02);
    g.add(wing);
  }
  return g;
}

function buildDesignedStud(top: JewelryTop, gem: GemColor, stones: number): THREE.Group {
  const g = new THREE.Group();
  const shaped = SHAPED_TOPS.includes(top);
  // same scale as the labret top, so the stone reads as a small set stone, not the whole frame
  g.add(buildTop(top === "none" ? "ball" : top, shaped ? 0.66 : 0.42, gem, stones, false));
  const pin = metalMesh(new THREE.CylinderGeometry(0.07, 0.07, 1.5, 20));
  pin.rotation.x = Math.PI / 2;
  pin.position.z = -0.95;
  g.add(pin);
  const back = butterflyBack();
  back.position.z = -1.35;
  g.add(back);
  g.rotation.y = shaped ? -0.5 : -0.6;
  g.rotation.x = 0.2;
  return g;
}

/** Turn an end so its +Z face points along `dir`. */
function aim(obj: THREE.Object3D, at: THREE.Vector3, dir: THREE.Vector3) {
  obj.position.copy(at);
  obj.quaternion.setFromUnitVectors(Z, dir.clone().normalize());
  return obj;
}

function buildDesignedBarbell(top: JewelryTop, gem: GemColor, stones: number, curved: boolean): THREE.Group {
  const g = new THREE.Group();
  const endTop = top === "none" ? "ball" : top;
  if (!curved) {
    const bar = metalMesh(new THREE.CylinderGeometry(0.09, 0.09, 2.6, 24));
    bar.rotation.z = Math.PI / 2;
    g.add(bar);
    for (const side of [-1, 1]) {
      const end = buildTop(endTop, 0.32, gem, stones);
      g.add(aim(end, new THREE.Vector3(side * 1.38, 0, 0), new THREE.Vector3(side, 0, 0)));
    }
    g.rotation.set(0.5, -0.4, 0.2);
    return g;
  }
  // navel bar: "(" shaped arc, small ball on top, decorative end hanging at the bottom
  const R = 1.05;
  const from = Math.PI * 0.6;
  const to = Math.PI * 1.4;
  const arcPoint = (a: number) => new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, 0);
  const pts = Array.from({ length: 25 }, (_, i) => arcPoint(from + ((to - from) * i) / 24));
  g.add(metalMesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.085, 12, false)));
  const tangentAt = (a: number, sign: number) =>
    new THREE.Vector3(-Math.sin(a), Math.cos(a), 0).multiplyScalar(sign);
  const small = buildBall(0.3);
  g.add(aim(small, arcPoint(from).add(tangentAt(from, -1).multiplyScalar(0.14)), tangentAt(from, -1)));
  const big = buildTop(endTop, 0.42, gem, stones);
  // decorative end faces the viewer, hanging under the bar's end
  big.position.copy(arcPoint(to).add(new THREE.Vector3(0.04, -0.38, 0.1)));
  g.add(big);
  g.rotation.set(0.15, -0.3, 0);
  return g;
}

const RING_TUBE: Record<"ring" | "hoop" | "clicker", number> = { ring: 0.12, hoop: 0.065, clicker: 0.11 };

/** Points along the front (bottom) arc of a unit ring, `count` evenly spread. */
function frontArc(count: number, start = Math.PI * 1.12, arc = Math.PI * 0.76) {
  return Array.from({ length: count }, (_, i) => start + arc * ((i + 0.5) / count));
}

function buildStyledRing(
  kind: "ring" | "hoop" | "clicker",
  style: RingStyle,
  gem: GemColor,
  stones: number,
  top: JewelryTop
): THREE.Group {
  const tube = RING_TUBE[kind];
  const withGem = gem !== "none" && stones > 0;
  const hinged = kind === "clicker";
  const g = new THREE.Group();

  if (style === "plain") {
    if (kind === "ring") return buildRing(withGem ? gem : "none", tube);
    if (kind === "hoop") return buildRing("none", tube);
  }

  const start = Math.PI * 1.12;
  const arc = Math.PI * 0.76;

  if (style === "horseshoe") {
    // open ring (~280°) with the gap at the bottom and a ball on each end
    const gap = (Math.PI * 2 - (280 / 180) * Math.PI) / 2;
    const band = metalMesh(new THREE.TorusGeometry(1, tube, 32, 160, Math.PI * 2 - gap * 2));
    band.rotation.z = -Math.PI / 2 + gap;
    g.add(band);
    const br = Math.max(tube * 2.1, 0.14);
    for (const a of [-Math.PI / 2 - gap, -Math.PI / 2 + gap]) {
      const ball = metalMesh(new THREE.SphereGeometry(br, 32, 24));
      ball.position.set(Math.cos(a), Math.sin(a), 0);
      g.add(ball);
    }
    if (kind === "ring") g.rotation.x = -0.25;
    return g;
  }

  if (style === "septum_v") {
    // ring opened at the bottom, closed by a V that points down
    const gap = 0.62;
    const band = metalMesh(new THREE.TorusGeometry(1, tube, 32, 160, Math.PI * 2 - gap * 2));
    band.rotation.z = -Math.PI / 2 + gap;
    g.add(band);
    const left = new THREE.Vector3(Math.cos(-Math.PI / 2 - gap), Math.sin(-Math.PI / 2 - gap), 0);
    const right = new THREE.Vector3(Math.cos(-Math.PI / 2 + gap), Math.sin(-Math.PI / 2 + gap), 0);
    const tip = new THREE.Vector3(0, -1.45, 0);
    const w = tube * 1.7;
    g.add(rod(left, tip, w), rod(right, tip, w));
    for (const p of [left, right]) {
      const joint = metalMesh(new THREE.SphereGeometry(w, 16, 12));
      joint.position.copy(p);
      g.add(joint);
    }
    const tipSet = withGem ? prongSetting(0.15, true) : metalMesh(new THREE.SphereGeometry(w * 1.3, 16, 12));
    tipSet.position.copy(tip).setZ(w * 0.6);
    g.add(tipSet);
    if (withGem && stones > 1) {
      const perLeg = Math.ceil((stones - 1) / 2);
      [left, right].forEach((p, leg) => {
        const n = leg === 0 ? perLeg : stones - 1 - perLeg;
        for (let i = 0; i < n; i++) {
          const t = (i + 0.6) / (n + 0.4);
          const s = brilliant(Math.min(0.08, 0.5 / Math.max(1, n)));
          s.position.copy(p).lerp(tip, t * 0.85).setZ(w * 0.9);
          g.add(s);
        }
      });
    }
    if (hinged) g.add(hingeAt(Math.PI * 0.62, tube));
    return g;
  }

  g.add(metalMesh(new THREE.TorusGeometry(1, tube, 40, 180)));

  if (style === "segment") {
    // beaded front segment with small caps at both ends
    const beads = 11;
    const br = Math.max(tube * 1.6, 0.13);
    for (const a of frontArc(beads, start, arc)) {
      const bead = metalMesh(new THREE.SphereGeometry(br, 20, 14));
      bead.position.set(Math.cos(a), Math.sin(a), 0);
      g.add(bead);
    }
    if (withGem) {
      const s = brilliant(br * 0.8);
      const a = start + arc / 2;
      s.position.set(Math.cos(a), Math.sin(a), br * 0.95);
      g.add(s);
    }
    if (hinged) g.add(hingeAt(start, tube));
    return g;
  }

  if (style === "charm_drop") {
    const bottom = new THREE.Vector3(0, -1 - tube, 0);
    const loop = metalMesh(new THREE.TorusGeometry(0.12, 0.028, 12, 40));
    loop.rotation.y = Math.PI / 2;
    loop.position.copy(bottom).add(new THREE.Vector3(0, -0.08, 0));
    g.add(loop);
    const charmTop = top === "none" || top === "ball" ? "gem" : top;
    const charm = buildTop(charmTop, 0.3, gem, withGem ? Math.max(1, stones) : 0);
    charm.position.copy(bottom).add(new THREE.Vector3(0, -0.5, 0.02));
    g.add(charm);
    if (hinged) g.add(hingeAt(start, tube));
    return g;
  }

  // "pave_front", and "plain" clickers: thick front segment + stones along the bottom
  if (kind === "clicker") {
    const seg = metalMesh(new THREE.TorusGeometry(1, 0.2, 32, 90, arc));
    seg.rotation.z = start;
    g.add(seg);
    g.add(hingeAt(start, tube));
  }
  if (withGem) {
    // stones sit on the front of the (thick) band, facing out along its surface normal
    const surface = kind === "clicker" ? 0.2 : tube;
    const rows = stones > 14 ? 2 : 1;
    const perRow = Math.ceil(stones / rows);
    const sr = Math.min(surface * 0.42, (arc / perRow) * 0.46);
    // angle around the tube's cross-section: π/2 = straight toward the viewer
    const phis = rows === 1 ? [Math.PI / 2] : [Math.PI / 2 - 0.5, Math.PI / 2 + 0.5];
    phis.forEach((phi, row) => {
      const n = row === 0 ? perRow : stones - perRow;
      // second row offset by half a stone so the rows interlock
      const shift = row === 1 && n < perRow ? 0.5 / perRow : 0;
      for (let i = 0; i < n; i++) {
        const a = start + arc * ((i + 0.5) / perRow + shift);
        const normal = new THREE.Vector3(Math.cos(a) * Math.cos(phi), Math.sin(a) * Math.cos(phi), Math.sin(phi));
        const s = smallStone(sr, true);
        s.position.set(Math.cos(a), Math.sin(a), 0).addScaledVector(normal, surface + sr * 0.15);
        s.quaternion.setFromUnitVectors(Z, normal);
        g.add(s);
      }
    });
  }
  if (kind === "ring") g.rotation.x = -0.25;
  return g;
}

function hingeAt(angle: number, tube: number): THREE.Mesh {
  const hinge = metalMesh(new THREE.CylinderGeometry(Math.max(0.15, tube * 1.3), Math.max(0.15, tube * 1.3), 0.34, 24));
  hinge.rotation.x = Math.PI / 2;
  hinge.position.set(Math.cos(angle), Math.sin(angle), 0);
  return hinge;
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

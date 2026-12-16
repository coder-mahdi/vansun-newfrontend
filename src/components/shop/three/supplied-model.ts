/**
 * Supplied 3D pieces: model data extracted from the studio's own three.js HTML files by the
 * WordPress plugin (geometry, materials incl. custom shaders, and the named views behind the
 * file's buttons). It is plain data for three's ObjectLoader; no code from the file runs here.
 *
 * The model is never scaled: its shaders may depend on real sizes, so cameras adapt to the model.
 */
import * as THREE from "three";

type Vec3 = [number, number, number];
type Part = { p: Vec3; q: [number, number, number, number]; s: Vec3; v: boolean };

type PoseData = {
  position: Vec3;
  target: Vec3;
  up: Vec3;
  /** Field of view (degrees) across the shorter side of the stage. */
  fov: number;
};

type ModelData = {
  format: "vansun-shop-model";
  toneMapping: number;
  toneMappingExposure: number;
  /** The source lit the piece with an environment map (not exportable; the shop's is used). */
  environment: boolean;
  camera: PoseData;
  views: (PoseData & { label: string; parts?: Record<string, Part> })[];
  scene: Record<string, unknown>;
};

export type CameraPose = { position: THREE.Vector3; target: THREE.Vector3; up: THREE.Vector3; fov: number };

export type SuppliedModel = {
  scene: THREE.Scene;
  /** Centre of the piece; the 360° view orbits around it. */
  center: THREE.Vector3;
  radius: number;
  /** Direction of the front view around the vertical axis (radians). */
  yaw: number;
  views: { label: string; pose: CameraPose; parts: Record<string, Part> }[];
  /** 360° view: camera turned by `angle` radians from the front. */
  spinPose: (angle: number) => CameraPose;
  /** Move parts towards a view (`null` = as built). Call with rising `t` (0–1). */
  partsTween: (view: number | null) => (t: number) => void;
  configure: (renderer: THREE.WebGLRenderer, env: THREE.Texture) => void;
  dispose: () => void;
};

const dataCache = new Map<string, Promise<ModelData>>();

function fetchModelData(url: string): Promise<ModelData> {
  const hit = dataCache.get(url);
  if (hit) return hit;
  const job = fetch(url).then(async (res) => {
    if (!res.ok) throw new Error(`3D model ${res.status}: ${url}`);
    const data = (await res.json()) as ModelData;
    if (data?.format !== "vansun-shop-model" || !data.scene || !Array.isArray(data.views)) {
      throw new Error(`Not a 3D model: ${url}`);
    }
    return data;
  });
  dataCache.set(url, job);
  job.catch(() => dataCache.delete(url)); // allow a retry
  return job;
}

/** Start downloading a model the shopper is about to pick. */
export function preloadSuppliedModel(url: string) {
  fetchModelData(url).catch(() => undefined);
}

type Packed = { type: string; b64?: string; array?: ArrayLike<number> };
const TYPED = { Float32Array, Int16Array, Uint16Array, Uint32Array } as const;

function unpack<T extends Packed>(a: T) {
  const Typed = TYPED[a.type as keyof typeof TYPED];
  if (a.b64 === undefined || !Typed) return a;
  const bytes = Uint8Array.from(atob(a.b64), (c) => c.charCodeAt(0));
  return { ...a, b64: undefined, array: new Typed(bytes.buffer) };
}

type GeometryJson = { data?: { attributes: Record<string, Packed>; index?: Packed } };

/** ObjectLoader JSON with its base64 buffers turned into typed arrays. */
function unpackScene(json: ModelData["scene"]) {
  const geometries = ((json.geometries as GeometryJson[] | undefined) ?? []).map((g) =>
    g.data
      ? {
          ...g,
          data: {
            ...g.data,
            attributes: Object.fromEntries(Object.entries(g.data.attributes).map(([k, a]) => [k, unpack(a)])),
            ...(g.data.index ? { index: unpack(g.data.index) } : {}),
          },
        }
      : g
  );
  return { ...json, geometries };
}

const toPose = (d: PoseData): CameraPose => ({
  position: new THREE.Vector3(...d.position),
  target: new THREE.Vector3(...d.target),
  up: new THREE.Vector3(...d.up),
  fov: d.fov,
});

const partOf = (o: THREE.Object3D): Part => ({
  p: o.position.toArray(),
  q: o.quaternion.toArray() as Part["q"],
  s: o.scale.toArray(),
  v: o.visible,
});

/** New instance of the model (own geometry/materials, so every user can dispose it). */
export async function loadSuppliedModel(url: string): Promise<SuppliedModel> {
  const data = await fetchModelData(url);
  const scene = (await new THREE.ObjectLoader().parseAsync(unpackScene(data.scene))) as THREE.Scene;

  let lights = 0;
  const box = new THREE.Box3();
  const objects = new Map<string, THREE.Object3D>();
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (o !== scene) objects.set(o.uuid, o);
    if ((o as THREE.Light).isLight) lights++;
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    // shadow catchers belong to the source page, not to the piece
    if ((mesh.material as THREE.Material & { isShadowMaterial?: boolean }).isShadowMaterial) mesh.visible = false;
    else if (mesh.visible) box.union(new THREE.Box3().setFromObject(mesh, true));
  });
  if (box.isEmpty()) throw new Error(`Empty 3D model: ${url}`);

  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3()).length();
  const front = new THREE.Vector3(...data.camera.position).sub(new THREE.Vector3(...data.camera.target));
  const yaw = Math.hypot(front.x, front.z) > 1e-3 ? Math.atan2(front.x, front.z) : 0;

  const base = new Map([...objects].map(([id, o]) => [id, partOf(o)]));
  const movable = new Set(data.views.flatMap((v) => Object.keys(v.parts ?? {})));

  return {
    scene,
    center,
    radius: size / 2,
    yaw,
    views: data.views.map((v) => ({ label: v.label, pose: toPose(v), parts: v.parts ?? {} })),
    spinPose: (angle) => {
      // same framing as the shop's other 3D models (camera at 0, 0.6, 6.2 around a ~3 unit piece)
      const k = size / 3.2;
      return {
        position: new THREE.Vector3(0, 0.6 * k, 6.2 * k)
          .applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw + angle)
          .add(center),
        target: center.clone(),
        up: new THREE.Vector3(0, 1, 0),
        fov: 32,
      };
    },
    partsTween: (view) => {
      const moves = [...movable].flatMap((id) => {
        const o = objects.get(id);
        const to = (view === null ? undefined : data.views[view]?.parts?.[id]) ?? base.get(id);
        return o && to ? [{ o, from: partOf(o), to }] : [];
      });
      return (t) => {
        for (const { o, from, to } of moves) {
          o.position.fromArray(from.p).lerp(new THREE.Vector3(...to.p), t);
          o.quaternion.fromArray(from.q).slerp(new THREE.Quaternion(...to.q), t);
          o.scale.fromArray(from.s).lerp(new THREE.Vector3(...to.s), t);
          if (t >= 1) o.visible = to.v;
          else if (to.v) o.visible = true;
        }
      };
    },
    configure: (renderer, env) => {
      renderer.toneMapping = data.toneMapping as THREE.ToneMapping;
      renderer.toneMappingExposure = data.toneMappingExposure;
      // metals are black without anything to reflect
      scene.environment = data.environment || lights === 0 ? env : null;
    },
    dispose: () => {
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose();
        for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
          if (!m) continue;
          for (const v of Object.values(m)) if (v instanceof THREE.Texture) v.dispose();
          m.dispose();
        }
      });
    },
  };
}

/** Point the camera; `pose.fov` spans the shorter side of the stage. */
export function applyPose(camera: THREE.PerspectiveCamera, pose: CameraPose, radius: number) {
  const half = Math.tan(THREE.MathUtils.degToRad(pose.fov / 2));
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(half / Math.min(1, camera.aspect)));
  camera.near = radius * 0.02;
  camera.far = pose.position.distanceTo(pose.target) + radius * 40;
  camera.up.copy(pose.up);
  camera.position.copy(pose.position);
  camera.lookAt(pose.target);
  camera.updateProjectionMatrix();
}

/** In-between pose: the camera swings around the piece instead of cutting through it. */
export function mixPoses(a: CameraPose, b: CameraPose, t: number): CameraPose {
  const sa = new THREE.Spherical().setFromVector3(a.position.clone().sub(a.target));
  const sb = new THREE.Spherical().setFromVector3(b.position.clone().sub(b.target));
  let turn = (sb.theta - sa.theta) % (Math.PI * 2);
  if (turn > Math.PI) turn -= Math.PI * 2;
  if (turn < -Math.PI) turn += Math.PI * 2;
  const mix = THREE.MathUtils.lerp;
  const target = a.target.clone().lerp(b.target, t);
  return {
    position: new THREE.Vector3()
      .setFromSpherical(new THREE.Spherical(mix(sa.radius, sb.radius, t), mix(sa.phi, sb.phi, t), sa.theta + turn * t))
      .add(target),
    target,
    up: a.up.clone().lerp(b.up, t).normalize(),
    fov: mix(a.fov, b.fov, t),
  };
}

/**
 * One shared offscreen WebGL renderer that bakes 360° frames of a model to image URLs.
 * Cards then "spin" by scrubbing frames — no WebGL context per card.
 */
import * as THREE from "three";
import {
  buildJewelry,
  configureRenderer,
  createStudioScene,
  designKey,
  disposeObject,
  type JewelryLook,
} from "./jewelry-model";
import { applyPose, loadSuppliedModel } from "./supplied-model";

export const SPIN_FRAMES = 24;
const SIZE = 560;

type Engine = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
};

let engine: Engine | null | undefined;
const cache = new Map<string, Promise<string[]>>();
let queue: Promise<unknown> = Promise.resolve();

function getEngine(): Engine | null {
  if (engine !== undefined) return engine;
  try {
    const canvas = document.createElement("canvas");
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(1);
    renderer.setSize(SIZE, SIZE, false);
    configureRenderer(renderer);
    const { scene } = createStudioScene(renderer);
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
    camera.position.set(0, 0.6, 6.2);
    camera.lookAt(0, 0, 0);
    engine = { renderer, scene, camera };
  } catch {
    engine = null;
  }
  return engine;
}

const nextTick = () =>
  new Promise<void>((r) =>
    "requestIdleCallback" in window
      ? window.requestIdleCallback(() => r(), { timeout: 120 })
      : setTimeout(r, 16)
  );

function lookKey(look: JewelryLook, frames: number) {
  // every design field is part of the key so cached frames never mix two designs
  return `${look.kind}|${look.metal}|${look.gem}|${designKey(look)}|${frames}`;
}

async function bakeProcedural(e: Engine, look: JewelryLook, frames: number) {
  const model = buildJewelry(look);
  e.scene.add(model);
  const out: string[] = [];
  try {
    for (let i = 0; i < frames; i++) {
      model.rotation.y = (i / frames) * Math.PI * 2;
      e.renderer.render(e.scene, e.camera);
      out.push(e.renderer.domElement.toDataURL("image/png"));
      if (i % 4 === 3) await nextTick();
    }
  } finally {
    e.scene.remove(model);
    disposeObject(model);
  }
  return out;
}

/** `null` when the supplied model can't be loaded (the procedural one is baked instead). */
async function bakeSupplied(e: Engine, url: string, frames: number) {
  try {
    const model = await loadSuppliedModel(url);
    const camera = new THREE.PerspectiveCamera(32, 1);
    const out: string[] = [];
    try {
      model.configure(e.renderer, e.scene.environment!);
      for (let i = 0; i < frames; i++) {
        applyPose(camera, model.spinPose(-(i / frames) * Math.PI * 2), model.radius);
        e.renderer.render(model.scene, camera);
        out.push(e.renderer.domElement.toDataURL("image/png"));
        if (i % 4 === 3) await nextTick();
      }
    } finally {
      configureRenderer(e.renderer);
      model.dispose();
    }
    return out;
  } catch (err) {
    console.error("[shop] 3D model:", err);
    return null;
  }
}

/**
 * Bake `frames` images rotating 360° around Y. `frames=1` returns the hero still.
 * Calls are serialized so only one bake runs at a time.
 */
export function bakeFrames(look: JewelryLook, frames: number): Promise<string[]> {
  const key = lookKey(look, frames);
  const hit = cache.get(key);
  if (hit) return hit;

  const job = queue.then(async () => {
    const e = getEngine();
    if (!e) return [];
    const out = (look.modelUrl && (await bakeSupplied(e, look.modelUrl, frames))) || (await bakeProcedural(e, look, frames));
    // frame 0 of the spin set doubles as the still
    if (frames > 1 && out[0]) cache.set(lookKey(look, 1), Promise.resolve([out[0]]));
    return out;
  });
  queue = job.catch(() => undefined);
  cache.set(key, job);
  return job;
}

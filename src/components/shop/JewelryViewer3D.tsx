"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { cn } from "@/lib/helpers";
import type { GemColor, JewelryModelKind, MetalFinish } from "@/types/shop";
import {
  applyFinish,
  buildJewelry,
  configureRenderer,
  createStudioScene,
  disposeObject,
  type JewelryDesign,
} from "./three/jewelry-model";

type Props = {
  kind: JewelryModelKind;
  metal: MetalFinish;
  gem: GemColor;
  /** Product design (top shape, stones…). Absent = generic model for `kind`. */
  design?: JewelryDesign | null;
  className?: string;
  /** Allow drag/zoom. Hero uses false (auto-spin + pointer parallax only). */
  interactive?: boolean;
  autoRotateSpeed?: number;
};

type Runtime = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  model: THREE.Group | null;
  controls: OrbitControls | null;
};

export function JewelryViewer3D({
  kind,
  metal,
  gem,
  design,
  className,
  interactive = true,
  autoRotateSpeed = 1.6,
}: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const rt = useRef<Runtime | null>(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [hinted, setHinted] = useState(false);

  // mount renderer once
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setFailed(true);
      return;
    }
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    configureRenderer(renderer);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    host.appendChild(renderer.domElement);
    renderer.domElement.classList.add("jewelry-viewer__canvas");

    const { scene, env } = createStudioScene(renderer);
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
    camera.position.set(0, 0.6, 6.2);

    let controls: OrbitControls | null = null;
    if (interactive) {
      controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.enablePan = false;
      // wheel zoom would hijack page scroll; pinch/drag rotate is enough here
      controls.enableZoom = false;
      controls.autoRotate = !reduceMotion;
      controls.autoRotateSpeed = autoRotateSpeed;
    }

    rt.current = { renderer, scene, camera, model: null, controls };

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = host;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    // pointer parallax for non-interactive (hero) mode
    const pointer = { x: 0, y: 0 };
    const onPointer = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      pointer.x = ((e.clientX - r.left) / r.width - 0.5) * 2;
      pointer.y = ((e.clientY - r.top) / r.height - 0.5) * 2;
    };
    if (!interactive) window.addEventListener("pointermove", onPointer);

    let resumeTimer: ReturnType<typeof setTimeout> | undefined;
    const onStart = () => {
      setHinted(true);
      if (controls) controls.autoRotate = false;
      clearTimeout(resumeTimer);
    };
    const onEnd = () => {
      resumeTimer = setTimeout(() => {
        if (controls && !reduceMotion) controls.autoRotate = true;
      }, 3500);
    };
    controls?.addEventListener("start", onStart);
    controls?.addEventListener("end", onEnd);

    // pause when off-screen
    let visible = true;
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    io.observe(host);

    const timer = new THREE.Timer();
    let frame = 0;
    const loop = (now?: number) => {
      frame = requestAnimationFrame(loop);
      timer.update(now);
      if (!visible) return;
      const dt = Math.min(timer.getDelta(), 0.05);
      const model = rt.current?.model;
      if (model) {
        // entrance: scale + spin settle
        const intro = Math.min(1, ((model.userData.intro as number) ?? 0) + dt * 1.4);
        model.userData.intro = intro;
        const e = 1 - Math.pow(1 - intro, 3);
        const s = model.userData.baseScale as number;
        model.scale.setScalar(s * (0.6 + 0.4 * e));
        if (!interactive) {
          model.rotation.y += dt * (reduceMotion ? 0 : 0.5);
          model.rotation.x += (pointer.y * 0.25 - model.rotation.x) * 0.05;
          model.rotation.z += (-pointer.x * 0.15 - model.rotation.z) * 0.05;
          model.position.y = reduceMotion ? 0 : Math.sin(timer.getElapsed() * 1.2) * 0.08;
        } else {
          model.rotation.y = (1 - e) * -1.6;
        }
      }
      controls?.update();
      renderer.render(scene, camera);
    };
    loop();
    setReady(true);

    return () => {
      cancelAnimationFrame(frame);
      timer.dispose();
      clearTimeout(resumeTimer);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onPointer);
      controls?.dispose();
      if (rt.current?.model) disposeObject(rt.current.model);
      env.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      rt.current = null;
    };
  }, [interactive, autoRotateSpeed]);

  // (re)build geometry when the model kind / design changes or gem toggles on/off
  const hasGem = gem !== "none";
  const top = design?.top;
  const gemCount = design?.gemCount;
  const ringStyle = design?.ringStyle;
  const curved = design?.curved;
  useEffect(() => {
    const r = rt.current;
    if (!r) return;
    if (r.model) {
      r.scene.remove(r.model);
      disposeObject(r.model);
    }
    const model = buildJewelry({ top, gemCount, ringStyle, curved, kind, metal, gem });
    model.userData.baseScale = model.scale.x;
    r.scene.add(model);
    r.model = model;
    // metal/gem are applied by the effect below; geometry depends on kind + gem presence
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, hasGem, top, gemCount, ringStyle, curved, ready]);

  // swap finish live without rebuilding
  useEffect(() => {
    const model = rt.current?.model;
    if (model) applyFinish(model, metal, gem);
  }, [metal, gem, ready]);

  return (
    <div className={cn("jewelry-viewer", className)}>
      <div ref={hostRef} className="jewelry-viewer__host" />
      <div className="jewelry-viewer__floor" aria-hidden />
      {failed && (
        <p className="jewelry-viewer__fallback">3D preview isn&apos;t supported on this device.</p>
      )}
      {interactive && !failed && (
        <p className={cn("jewelry-viewer__hint", hinted && "jewelry-viewer__hint--hidden")}>
          <span aria-hidden>⟲</span> Drag to rotate in 3D
        </p>
      )}
    </div>
  );
}

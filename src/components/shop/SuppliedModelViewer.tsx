"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { cn } from "@/lib/helpers";
import { configureRenderer, createStudioScene } from "./three/jewelry-model";
import { applyPose, loadSuppliedModel, mixPoses, type CameraPose } from "./three/supplied-model";

type Props = {
  url: string;
  /** Name of one of the model's views; `null` = slowly turning 360° view. */
  view: string | null;
  /** View names, once the model is loaded. */
  onViews?: (labels: string[]) => void;
  /** Shown instead when the model can't be loaded. */
  fallback: ReactNode;
  className?: string;
};

type Runtime = {
  goTo: (view: string | null) => void;
  /** What the shopper is looking at, so another colour of the piece can take over in place. */
  state: () => { view: string | null; angle: number };
  dispose: () => void;
};

const TWEEN_MS = 900;

/** Live viewer for a supplied model: auto-rotating 360° view plus the piece's own named views. */
export function SuppliedModelViewer({ url, view, onViews, fallback, className }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const rt = useRef<Runtime | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const failed = failedUrl === url;
  const [hinted, setHinted] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let cancelled = false;

    loadSuppliedModel(url)
      .then((model) => {
        if (cancelled) return model.dispose();

        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        configureRenderer(renderer);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.domElement.classList.add("jewelry-viewer__canvas");
        host.appendChild(renderer.domElement);
        const { env } = createStudioScene(renderer);
        model.configure(renderer, env);

        const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.08;
        controls.enablePan = false;
        // wheel zoom would hijack page scroll; the close-up views cover it
        controls.enableZoom = false;
        controls.autoRotateSpeed = 1.6;

        // another colour of the same piece: keep the view, without a new entrance
        const before = rt.current?.state() ?? null;
        const indexOf = (label: string | null) => {
          const i = label === null ? -1 : model.views.findIndex((v) => v.label === label);
          return i < 0 ? null : i;
        };

        let current: number | null = indexOf(before?.view ?? null);
        let pose: CameraPose = model.spinPose(0);
        let tween: { from: CameraPose; to: CameraPose; parts: (t: number) => void; start: number } | null = null;
        let resumeTimer: ReturnType<typeof setTimeout> | undefined;

        const place = (p: CameraPose) => {
          pose = p;
          applyPose(camera, p, model.radius);
          controls.target.copy(p.target);
        };
        const land = () => {
          tween = null;
          controls.enabled = true;
          controls.autoRotate = current === null && !reduceMotion;
        };
        const start = (to: CameraPose, from: CameraPose, parts: (t: number) => void) => {
          clearTimeout(resumeTimer);
          controls.enabled = false;
          controls.autoRotate = false;
          if (reduceMotion) {
            parts(1);
            place(to);
            land();
          } else {
            tween = { from, to, parts, start: performance.now() };
          }
        };
        const goTo = (label: string | null) => {
          const next = indexOf(label);
          if (next === current) return;
          current = next;
          // drop leftover spin so the new view stands still
          controls.enableDamping = false;
          controls.update();
          controls.enableDamping = true;
          // start from where the shopper left the camera
          const from = { ...pose, position: camera.position.clone(), target: controls.target.clone() };
          start(next === null ? model.spinPose(0) : model.views[next].pose, from, model.partsTween(next));
        };

        const resize = () => {
          const { clientWidth: w, clientHeight: h } = host;
          if (!w || !h) return;
          renderer.setSize(w, h, false);
          camera.aspect = w / h;
          applyPose(camera, { ...pose, position: camera.position, target: controls.target }, model.radius);
        };
        if (before) {
          model.partsTween(current)(1);
          place(current === null ? model.spinPose(before.angle) : model.views[current].pose);
          resize();
          land();
        } else {
          // entrance: turn in from the side and a little further away
          const front = model.spinPose(0);
          const away = model.spinPose(-1.6);
          away.position.sub(away.target).multiplyScalar(1.5).add(away.target);
          place(reduceMotion ? front : away);
          resize();
          start(front, away, () => {});
        }

        const ro = new ResizeObserver(resize);
        ro.observe(host);
        controls.addEventListener("start", () => {
          setHinted(true);
          controls.autoRotate = false;
          clearTimeout(resumeTimer);
        });
        controls.addEventListener("end", () => {
          resumeTimer = setTimeout(() => {
            if (current === null && !tween && !reduceMotion) controls.autoRotate = true;
          }, 3500);
        });

        // pause when off-screen
        let visible = true;
        const io = new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
        });
        io.observe(host);

        let frame = 0;
        const loop = () => {
          frame = requestAnimationFrame(loop);
          if (!visible) return;
          if (tween) {
            const t = Math.min(1, (performance.now() - tween.start) / TWEEN_MS);
            const e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
            tween.parts(e);
            place(t >= 1 ? tween.to : mixPoses(tween.from, tween.to, e));
            if (t >= 1) land();
          } else {
            controls.update();
          }
          renderer.render(model.scene, camera);
        };
        loop();

        rt.current?.dispose();
        rt.current = {
          goTo,
          state: () => {
            const offset = camera.position.clone().sub(controls.target);
            return {
              view: current === null ? null : model.views[current].label,
              angle: Math.atan2(offset.x, offset.z) - model.yaw,
            };
          },
          dispose: () => {
            cancelAnimationFrame(frame);
            clearTimeout(resumeTimer);
            ro.disconnect();
            io.disconnect();
            controls.dispose();
            model.dispose();
            env.dispose();
            renderer.dispose();
            renderer.domElement.remove();
          },
        };
        setLoadedUrl(url);
        onViews?.(model.views.map((v) => v.label));
      })
      .catch((e) => {
        if (cancelled) return;
        console.error("[shop] 3D model:", e);
        rt.current?.dispose();
        rt.current = null;
        setFailedUrl(url);
      });

    // the current model stays on screen until the next one has loaded
    return () => {
      cancelled = true;
    };
  }, [url, onViews]);

  useEffect(
    () => () => {
      rt.current?.dispose();
      rt.current = null;
    },
    []
  );

  useEffect(() => {
    rt.current?.goTo(view);
  }, [view, loadedUrl]);

  if (failed) return fallback;

  return (
    <div className={cn("jewelry-viewer", view !== null && "jewelry-viewer--view", className)}>
      <div ref={hostRef} className="jewelry-viewer__host" />
      <div className="jewelry-viewer__floor" aria-hidden />
      <p className={cn("jewelry-viewer__hint", (hinted || view !== null) && "jewelry-viewer__hint--hidden")}>
        <span aria-hidden>⟲</span> Drag to rotate in 3D
      </p>
    </div>
  );
}

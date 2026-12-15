"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/helpers";
import type { GemColor, JewelryModelKind, MetalFinish } from "@/types/shop";
import { bakeFrames, SPIN_FRAMES } from "./three/frame-renderer";
import { designKey, type JewelryDesign } from "./three/jewelry-model";

type Props = {
  kind: JewelryModelKind;
  metal: MetalFinish;
  gem: GemColor;
  /** Product design (top shape, stones…). Absent = generic model for `kind`. */
  design?: JewelryDesign | null;
  alt: string;
  className?: string;
  /** When true, scrubbing the pointer across the image spins the piece 360°. */
  spinOnHover?: boolean;
};

/**
 * Product visual rendered from the 3D model (baked frames).
 * Hover → frames load once, then the pointer X position scrubs the rotation.
 */
export function JewelrySpinImage({ kind, metal, gem, design, alt, className, spinOnHover = true }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const look = `${kind}|${metal}|${gem}|${designKey(design)}`;
  // primitives so effects only re-run when the design itself changes
  const top = design?.top;
  const gemCount = design?.gemCount;
  const ringStyle = design?.ringStyle;
  const curved = design?.curved;
  const modelUrl = design?.modelUrl;
  // results are tagged with the look they belong to, so a variant change never shows stale frames
  const [stillState, setStill] = useState<{ look: string; src: string } | null>(null);
  const [framesState, setFrames] = useState<{ look: string; list: string[] } | null>(null);
  const still = stillState?.look === look ? stillState.src : null;
  const frames = framesState?.look === look ? framesState.list : null;
  const [idx, setIdx] = useState(0);
  const [hover, setHover] = useState(false);
  const autoRef = useRef<number>(0);

  // still image when scrolled near the viewport
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let cancelled = false;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        bakeFrames({ top, gemCount, ringStyle, curved, modelUrl, kind, metal, gem }, 1).then((f) => {
          if (!cancelled && f[0]) setStill({ look, src: f[0] });
        });
      },
      { rootMargin: "200px" }
    );
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
    };
  }, [kind, metal, gem, top, gemCount, ringStyle, curved, modelUrl, look]);

  const ensureFrames = () => {
    if (!spinOnHover || frames) return;
    bakeFrames({ ...design, kind, metal, gem }, SPIN_FRAMES).then((f) => {
      if (f.length) setFrames({ look, list: f });
    });
  };

  // gentle auto-spin while hovered and pointer is still
  useEffect(() => {
    if (!hover || !frames) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      if (Date.now() - autoRef.current < 900) return;
      setIdx((i) => (i + 1) % frames.length);
    }, 70);
    return () => window.clearInterval(id);
  }, [hover, frames]);

  const onMove = (e: React.PointerEvent) => {
    if (!frames) return;
    const r = e.currentTarget.getBoundingClientRect();
    const t = (e.clientX - r.left) / r.width;
    autoRef.current = Date.now();
    setIdx(Math.round(t * (frames.length - 1) * 1.5) % frames.length);
  };

  const src = frames?.[idx % frames.length] ?? still;

  return (
    <div
      ref={ref}
      className={cn("jewelry-spin", hover && !!frames && "jewelry-spin--spinning", className)}
      onPointerEnter={() => {
        setHover(true);
        ensureFrames();
      }}
      onPointerLeave={() => {
        setHover(false);
        setIdx(0);
      }}
      onPointerMove={onMove}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- data URL from the 3D renderer
        <img className="jewelry-spin__img" src={src} alt={alt} draggable={false} />
      ) : (
        <div className="jewelry-spin__placeholder" aria-label={alt} role="img" />
      )}
      {spinOnHover && <span className="jewelry-spin__badge" aria-hidden>360°</span>}
    </div>
  );
}

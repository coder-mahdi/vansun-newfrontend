"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/helpers";

type Props = {
  children: ReactNode;
  className?: string;
  /** Stagger index → transition-delay. */
  index?: number;
  as?: "div" | "section" | "li" | "article";
  variant?: "up" | "fade" | "scale";
};

/** Fades/slides children in once they enter the viewport. */
export function Reveal({ children, className, index = 0, as: Tag = "div", variant = "up" }: Props) {
  const ref = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <Tag
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ref={ref as any}
      className={cn("shop-reveal", `shop-reveal--${variant}`, shown && "is-visible", className)}
      style={{ "--reveal-i": index } as CSSProperties}
    >
      {children}
    </Tag>
  );
}

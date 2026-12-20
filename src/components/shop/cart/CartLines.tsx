"use client";

import Link from "next/link";
import { GEM_LABEL } from "@/data/shop-catalog";
import { cn } from "@/lib/helpers";
import { formatCad, shopProductHref } from "@/lib/shop-format";
import { lookDesign } from "@/lib/shop-look";
import type { CartLine, MetalFinish } from "@/types/shop";
import { JewelrySpinImage } from "../JewelrySpinImage";
import { cartActions } from "./cart-store";

/** Only for carts saved without labels: says the colour, never claims a gold grade. */
const METAL_COLOR: Record<MetalFinish, string> = {
  titanium: "Titanium",
  gold: "Gold",
  "rose-gold": "Rose gold",
  black: "Black",
};

export function variantSummary(l: CartLine) {
  return [
    l.metalLabel ?? METAL_COLOR[l.metal] ?? l.metal,
    l.gem !== "none" ? (l.gemLabel ?? GEM_LABEL[l.gem] ?? l.gem) : null,
    l.gauge,
    l.size,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function CartLines({
  lines,
  compact,
  onNavigate,
  readOnly,
  highlight,
}: {
  lines: CartLine[];
  /** Key of a line to mark as just added. */
  highlight?: string | null;
  compact?: boolean;
  onNavigate?: () => void;
  readOnly?: boolean;
}) {
  return (
    <ul className={cn("cart-lines", compact && "cart-lines--compact")}>
      {lines.map((l, i) => (
        <li
          key={l.key}
          data-key={l.key}
          className={cn("cart-line", l.key === highlight && "cart-line--added")}
          style={{ animationDelay: `${i * 60}ms` }}
        >
          <Link href={shopProductHref(l.slug)} className="cart-line__thumb" onClick={onNavigate}>
            <JewelrySpinImage
              kind={l.model}
              metal={l.metal}
              gem={l.look?.gemColor ?? l.gem}
              design={lookDesign(l.look)}
              alt={l.name}
              spinOnHover={false}
            />
          </Link>
          <div className="cart-line__info">
            <Link href={shopProductHref(l.slug)} className="cart-line__name" onClick={onNavigate}>
              {l.name}
            </Link>
            <p className="cart-line__variant">{variantSummary(l)}</p>
            {readOnly ? (
              <p className="cart-line__qty-text">Qty {l.quantity}</p>
            ) : (
              <div className="cart-line__controls">
                <div className="qty">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => cartActions.setQuantity(l.key, l.quantity - 1)}
                  >
                    −
                  </button>
                  <span aria-live="polite">{l.quantity}</span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => cartActions.setQuantity(l.key, l.quantity + 1)}
                    disabled={l.quantity >= 10}
                  >
                    +
                  </button>
                </div>
                <button type="button" className="cart-line__remove" onClick={() => cartActions.remove(l.key)}>
                  Remove
                </button>
              </div>
            )}
          </div>
          <p className="cart-line__price">{formatCad(l.unitPrice * l.quantity)}</p>
        </li>
      ))}
    </ul>
  );
}

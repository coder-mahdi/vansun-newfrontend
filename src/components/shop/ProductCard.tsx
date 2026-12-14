"use client";

import Link from "next/link";
import { useRef, useState, type CSSProperties } from "react";
import { cn } from "@/lib/helpers";
import { findVariant, formatCad, shopProductHref, variantPrice } from "@/lib/shop-format";
import { cartLook, defaultGem, defaultMetal } from "@/lib/shop-look";
import type { MetalFinish, ShopProduct } from "@/types/shop";
import { cartActions } from "./cart/cart-store";
import { ProductVisual } from "./ProductVisual";

const SWATCH: Record<MetalFinish, string> = {
  titanium: "linear-gradient(135deg,#f4f6f8,#a9b0b8)",
  gold: "linear-gradient(135deg,#fbe3a1,#c9952f)",
  "rose-gold": "linear-gradient(135deg,#ffd6c8,#c97e68)",
  black: "linear-gradient(135deg,#5b5753,#121110)",
};

export function metalSwatch(id: MetalFinish) {
  return SWATCH[id] ?? SWATCH.titanium;
}

export function ProductCard({ product, priority }: { product: ShopProduct; priority?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const [metal, setMetal] = useState<MetalFinish>(() => defaultMetal(product));
  const [added, setAdded] = useState(false);
  const gem = defaultGem(product);
  const price = variantPrice(product, metal, gem);

  const onMove = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el || e.pointerType !== "mouse") return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty("--rx", `${(0.5 - y) * 10}deg`);
    el.style.setProperty("--ry", `${(x - 0.5) * 12}deg`);
    el.style.setProperty("--mx", `${x * 100}%`);
    el.style.setProperty("--my", `${y * 100}%`);
  };
  const onLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
  };

  const quickAdd = () => {
    // with live variants, quick add picks an in-stock gauge/size for the chosen metal
    const v = product.variants?.length ? findVariant(product, metal, gem) : null;
    if (product.variants?.length && !v?.inStock) return;
    cartActions.add({
      slug: product.slug,
      name: product.name,
      model: product.model,
      metal,
      gem,
      gauge: v?.gauge ?? product.gauges[0] ?? "",
      size: v?.size ?? product.sizes[0] ?? "",
      unitPrice: v?.price ?? price,
      quantity: 1,
      look: cartLook(product, gem),
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  };

  return (
    <article
      ref={ref}
      className={cn("product-card", !product.inStock && "product-card--soldout")}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      style={{ "--rx": "0deg", "--ry": "0deg" } as CSSProperties}
    >
      <div className="product-card__inner">
        <Link href={shopProductHref(product.slug)} className="product-card__media" aria-label={product.name}>
          <ProductVisual product={product} metal={metal} gem={gem} />
          <span className="product-card__shine" aria-hidden />
          {(product.badges?.length || !product.inStock) && (
            <span className="product-card__badges">
              {!product.inStock && <span className="product-card__badge product-card__badge--muted">Sold out</span>}
              {product.badges?.map((b) => (
                <span key={b} className="product-card__badge">
                  {b}
                </span>
              ))}
            </span>
          )}
          {priority && <span className="sr-only">Featured</span>}
        </Link>

        <div className="product-card__body">
          <div className="product-card__row">
            <h3 className="product-card__name">
              <Link href={shopProductHref(product.slug)}>{product.name}</Link>
            </h3>
            <p className="product-card__price">
              {product.compareAtPrice && (
                <s className="product-card__compare">{formatCad(product.compareAtPrice)}</s>
              )}
              <span key={price} className="product-card__price-value">
                {formatCad(price)}
              </span>
            </p>
          </div>
          <p className="product-card__subtitle">{product.subtitle}</p>
          <div className="product-card__row product-card__row--foot">
            <ul className="product-card__swatches" aria-label="Metal">
              {product.metals.map((mm) => (
                <li key={mm.id}>
                  <button
                    type="button"
                    className={cn("swatch", mm.id === metal && "swatch--active")}
                    style={{ background: metalSwatch(mm.id) }}
                    aria-label={mm.label}
                    aria-pressed={mm.id === metal}
                    onClick={() => setMetal(mm.id)}
                    onPointerEnter={() => setMetal(mm.id)}
                  />
                </li>
              ))}
            </ul>
            <button
              type="button"
              className={cn("product-card__add", added && "product-card__add--done")}
              onClick={quickAdd}
              disabled={!product.inStock}
            >
              {added ? "Added ✓" : product.inStock ? "Quick add" : "Notify me"}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

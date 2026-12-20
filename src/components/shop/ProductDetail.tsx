"use client";

import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { contentImageUrl } from "@/lib/content-assets";
import { cn } from "@/lib/helpers";
import { formatCad, variantInStock, variantPrice } from "@/lib/shop-format";
import { cartLook, defaultGem, defaultMetal, lookDesign, lookFor, pieceName, visualGem } from "@/lib/shop-look";
import type { GemColor, MetalFinish, ShopProduct } from "@/types/shop";
import { cartActions } from "./cart/cart-store";
import { JewelryViewer3D } from "./JewelryViewer3D";
import { SuppliedModelViewer } from "./SuppliedModelViewer";
import { preloadSuppliedModel } from "./three/supplied-model";
import { metalSwatch } from "./ProductCard";
import { useShopSettings } from "./ShopSettingsContext";

const GEM_SWATCH: Record<GemColor, string> = {
  clear: "radial-gradient(circle at 30% 30%,#fff,#dfe8f2 45%,#9fb2c6)",
  opal: "radial-gradient(circle at 30% 30%,#fff,#a6e4ff 40%,#c7a6ff 75%,#7fd3c8)",
  emerald: "radial-gradient(circle at 30% 30%,#c9ffe4,#2fb47a 50%,#0d5c3a)",
  ruby: "radial-gradient(circle at 30% 30%,#ffd0da,#e0294f 50%,#7a0c25)",
  sapphire: "radial-gradient(circle at 30% 30%,#d6e0ff,#3a5ee0 50%,#14246e)",
  none: "repeating-linear-gradient(45deg,#e7e2d4 0 3px,#f7f4ea 3px 6px)",
};

function flyToBag(from: HTMLElement) {
  const target = document.querySelector<HTMLElement>(".shop-subnav__bag");
  if (!target || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const a = from.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  const dot = document.createElement("span");
  dot.className = "fly-dot";
  dot.style.left = `${a.left + a.width / 2}px`;
  dot.style.top = `${a.top + a.height / 2}px`;
  document.body.appendChild(dot);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  dot
    .animate(
      [
        { transform: "translate(-50%,-50%) scale(1)", opacity: 1 },
        { transform: `translate(calc(-50% + ${dx * 0.5}px), calc(-50% + ${dy - 120}px)) scale(1.3)`, opacity: 1, offset: 0.5 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.3)`, opacity: 0.2 },
      ],
      { duration: 750, easing: "cubic-bezier(.5,0,.3,1)" }
    )
    .finished.finally(() => dot.remove());
}

type Tab = "studio" | "photos";

function defaultSelection(product: ShopProduct) {
  const base = {
    metal: defaultMetal(product),
    gem: defaultGem(product),
    gauge: product.gauges[0] ?? "",
    size: product.sizes[0] ?? "",
  };
  const inStock = (product.variants ?? []).filter((v) => v.inStock);
  // prefer the design's own metal when a buyable variant has it
  const own = product.look ? inStock.filter((v) => v.metal === base.metal || v.metal === null) : [];
  const best = [...(own.length ? own : inStock)].sort((a, b) => a.price - b.price)[0];
  if (!best) return base;
  return {
    metal: best.metal ?? base.metal,
    gem: best.gem ?? base.gem,
    gauge: best.gauge ?? base.gauge,
    size: best.size ?? base.size,
  };
}

/**
 * Colour from the link (`?metal=gold&stone=ruby`, set by the shop list). Own component in a
 * Suspense boundary so the rest of the page stays statically rendered.
 */
function ColorFromLink({ onColor }: { onColor: (metal: string | null, gem: string | null) => void }) {
  const params = useSearchParams();
  const metal = params.get("metal");
  const gem = params.get("stone");
  useEffect(() => onColor(metal, gem), [metal, gem, onColor]);
  return null;
}

export function ProductDetail({ product }: { product: ShopProduct }) {
  // start on the cheapest in-stock combination so the first view is always buyable
  const start = defaultSelection(product);
  const settings = useShopSettings();
  const [metal, setMetal] = useState<MetalFinish>(start.metal);
  const [gem, setGem] = useState<GemColor>(start.gem);
  const [gauge, setGauge] = useState(start.gauge);
  const [size, setSize] = useState(start.size);
  const [qty, setQty] = useState(1);
  const [tab, setTab] = useState<Tab>("studio");
  const [photo, setPhoto] = useState(0);
  // supplied 3D models: named views from the model (`null` = turning 360° view)
  const [views, setViews] = useState<string[]>([]);
  const [view, setView] = useState<string | null>(null);
  const look = lookFor(product, metal, gem);

  const pickFromLink = useCallback(
    (m: string | null, g: string | null) => {
      const linkedMetal = product.metals.find((x) => x.id === m)?.id;
      const linkedGem = product.gems.find((x) => x.id === g)?.id;
      if (linkedMetal) setMetal(linkedMetal);
      if (linkedGem) setGem(linkedGem);
    },
    [product]
  );
  /** Select a colour; products with several colours also get it in the address, for sharing. */
  const pick = (m: MetalFinish, g: GemColor) => {
    setMetal(m);
    setGem(g);
    if (product.colors?.length) {
      window.history.replaceState(null, "", `?${new URLSearchParams({ metal: m, stone: g })}`);
    }
  };
  const preload = (m: MetalFinish, g: GemColor) => {
    const url = lookFor(product, m, g)?.modelUrl;
    if (url) preloadSuppliedModel(url);
  };
  const [added, setAdded] = useState(false);
  const addRef = useRef<HTMLButtonElement>(null);

  const price = variantPrice(product, metal, gem, gauge || undefined, size || undefined);
  const available = variantInStock(product, metal, gem, gauge || undefined, size || undefined);
  const metalLabel = product.metals.find((m) => m.id === metal)?.label;
  const gemLabel = product.gems.find((g) => g.id === gem)?.label;
  const name = pieceName(product, metal, gem);

  const add = () => {
    cartActions.add(
      {
        slug: product.slug,
        name,
        model: product.model,
        metal,
        gem,
        metalLabel,
        gemLabel,
        gauge,
        size,
        unitPrice: price,
        quantity: qty,
        look: cartLook(product, metal, gem),
      },
      false
    );
    if (addRef.current) flyToBag(addRef.current);
    setAdded(true);
    setTimeout(() => {
      setAdded(false);
      cartActions.openDrawer();
    }, 800);
  };

  const viewer = (
    <JewelryViewer3D
      kind={product.model}
      metal={metal}
      gem={visualGem(product.look, product.gems, gem)}
      design={lookDesign(look)}
      className="pdp__viewer"
    />
  );

  return (
    <div className="pdp">
      <Suspense fallback={null}>
        <ColorFromLink onColor={pickFromLink} />
      </Suspense>
      <div className="pdp__stage">
        {product.images.length > 0 && (
          <div className="pdp__tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "studio"}
              className={cn("pdp__tab", tab === "studio" && "pdp__tab--active")}
              onClick={() => setTab("studio")}
            >
              3D studio
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "photos"}
              className={cn("pdp__tab", tab === "photos" && "pdp__tab--active")}
              onClick={() => setTab("photos")}
            >
              Photos
            </button>
          </div>
        )}

        <div className="pdp__stage-frame">
          <div className="pdp__glow" style={{ background: metalSwatch(metal) }} aria-hidden />
          {tab === "studio" ? (
            look?.modelUrl ? (
              <SuppliedModelViewer
                url={look.modelUrl}
                view={view}
                onViews={setViews}
                fallback={viewer}
                className="pdp__viewer"
              />
            ) : (
              viewer
            )
          ) : (
            <div className="pdp__photo">
              {product.images[photo] && (
                <Image
                  key={photo}
                  src={contentImageUrl(product.images[photo].localFile, product.images[photo].cmsUrl)}
                  alt={product.images[photo].alt}
                  fill
                  sizes="(max-width: 900px) 100vw, 55vw"
                  className="pdp__photo-img"
                />
              )}
            </div>
          )}
          <p className="pdp__stage-caption">
            <span key={metal + gem} className="pdp__stage-caption-text">
              {metalLabel}
              {gem !== "none" && ` · ${gemLabel}`}
            </span>
          </p>
        </div>

        {tab === "studio" && look?.modelUrl && views.length > 0 && (
          <div className="pdp__views" role="group" aria-label="3D views">
            {["360°", ...views].map((label, i) => {
              const target = i === 0 ? null : label;
              return (
                <button
                  key={`${i}-${label}`}
                  type="button"
                  className={cn("pdp__view", view === target && "pdp__view--active")}
                  aria-pressed={view === target}
                  onClick={() => setView(target)}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}

        {tab === "photos" && product.images.length > 1 && (
          <div className="pdp__thumbs">
            {product.images.map((img, i) => (
              <button
                key={img.localFile + i}
                type="button"
                className={cn("pdp__thumb", i === photo && "pdp__thumb--active")}
                onClick={() => setPhoto(i)}
                aria-label={`Photo ${i + 1}`}
              >
                <Image src={contentImageUrl(img.localFile, img.cmsUrl)} alt="" fill sizes="80px" />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="pdp__panel">
        <div className="pdp__head">
          {product.badges?.map((b) => (
            <span key={b} className="pdp__badge">
              {b}
            </span>
          ))}
          <h1 className="pdp__title">{name}</h1>
          <p className="pdp__subtitle">{product.subtitle}</p>
          <p className="pdp__price">
            <span key={price} className="pdp__price-value">
              {formatCad(price)}
            </span>
            {product.compareAtPrice && <s className="pdp__compare">{formatCad(product.compareAtPrice)}</s>}
            <span className="pdp__tax">CAD · tax not included</span>
          </p>
        </div>

        <fieldset className="pdp__option">
          <legend>
            Metal <span>{metalLabel}</span>
          </legend>
          <div className="pdp__swatches">
            {product.metals.map((m) => (
              <button
                key={m.id}
                type="button"
                className={cn("swatch swatch--lg", metal === m.id && "swatch--active")}
                style={{ background: metalSwatch(m.id) }}
                onClick={() => pick(m.id, gem)}
                onPointerEnter={() => preload(m.id, gem)}
                aria-pressed={metal === m.id}
                aria-label={`${m.label}${m.priceDelta ? ` (+${formatCad(m.priceDelta)})` : ""}`}
                title={m.label}
              />
            ))}
          </div>
        </fieldset>

        {product.gems.length > 1 || product.gems[0]?.id !== "none" ? (
          <fieldset className="pdp__option">
            <legend>
              Stone <span>{gemLabel}</span>
            </legend>
            <div className="pdp__swatches">
              {product.gems.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className={cn("swatch swatch--lg swatch--gem", gem === g.id && "swatch--active")}
                  style={{ background: GEM_SWATCH[g.id] ?? GEM_SWATCH.clear }}
                  onClick={() => pick(metal, g.id)}
                  onPointerEnter={() => preload(metal, g.id)}
                  aria-pressed={gem === g.id}
                  aria-label={g.label}
                  title={g.label}
                />
              ))}
            </div>
          </fieldset>
        ) : null}

        {product.gauges.length > 0 && (
          <fieldset className="pdp__option">
            <legend>Gauge</legend>
            <div className="pdp__pills">
              {product.gauges.map((v) => (
                <button
                  key={v}
                  type="button"
                  className={cn("pill", gauge === v && "pill--active")}
                  onClick={() => setGauge(v)}
                  aria-pressed={gauge === v}
                >
                  {v}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {product.sizes.length > 0 && (
          <fieldset className="pdp__option">
            <legend>Size</legend>
            <div className="pdp__pills">
              {product.sizes.map((v) => (
                <button
                  key={v}
                  type="button"
                  className={cn("pill", size === v && "pill--active")}
                  onClick={() => setSize(v)}
                  aria-pressed={size === v}
                >
                  {v}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <div className="pdp__buy">
          <div className="qty qty--lg">
            <button type="button" aria-label="Decrease" onClick={() => setQty((q) => Math.max(1, q - 1))}>
              −
            </button>
            <span>{qty}</span>
            <button type="button" aria-label="Increase" onClick={() => setQty((q) => Math.min(10, q + 1))}>
              +
            </button>
          </div>
          <button
            ref={addRef}
            type="button"
            className={cn("shop-btn shop-btn--primary pdp__add", added && "pdp__add--done")}
            onClick={add}
            disabled={!available}
          >
            <span className="pdp__add-label">
              {!product.inStock
                ? "Sold out"
                : !available
                  ? "Unavailable in this option"
                  : added
                    ? "Added to bag ✓"
                    : `Add to bag — ${formatCad(price * qty)}`}
            </span>
          </button>
        </div>

        <ul className="pdp__perks">
          <li>✦ Implant-grade, nickel-free</li>
          {settings.pickupEnabled && <li>✦ Free pickup at our Granville St studio</li>}
          <li>
            ✦{" "}
            {settings.freeShippingThreshold > 0
              ? `Free shipping on orders ${formatCad(settings.freeShippingThreshold)}+ · `
              : ""}
            Ships within Canada only
          </li>
        </ul>

        <div className="pdp__details">
          <details open>
            <summary>Description</summary>
            <p>{product.description}</p>
            {product.placements.length > 0 && (
              <p className="pdp__placements">
                {product.placements.map((p) => (
                  <span key={p} className="pill pill--static">
                    {p}
                  </span>
                ))}
              </p>
            )}
          </details>
          <details>
            <summary>Material &amp; care</summary>
            <p>
              {product.material}. Clean with sterile saline only. Jewelry changes should be done on fully healed
              piercings — our piercers will fit it for free in studio.
            </p>
          </details>
          <details>
            <summary>Shipping &amp; returns</summary>
            <p>
              Ships from Vancouver in 1–2 business days, or pick up in studio. For hygiene reasons body jewelry can
              only be returned unopened within 14 days.
            </p>
          </details>
        </div>
      </div>

      <div className="pdp__sticky" aria-hidden={!product.inStock}>
        <div>
          <strong>{name}</strong>
          <span>{formatCad(price * qty)}</span>
        </div>
        <button type="button" className="shop-btn shop-btn--primary" onClick={add} disabled={!available}>
          {added ? "Added ✓" : "Add to bag"}
        </button>
      </div>
    </div>
  );
}

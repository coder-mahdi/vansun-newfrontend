"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { SHOP_CATEGORIES } from "@/data/shop-catalog";
import { cn } from "@/lib/helpers";
import { shopCategoryHref } from "@/lib/shop-format";
import { shopListings } from "@/lib/shop-listings";
import type { MetalFinish, ShopCategorySlug, ShopProduct } from "@/types/shop";
import { metalSwatch, ProductCard } from "./ProductCard";
import { Reveal } from "./Reveal";

type Sort = "featured" | "price-asc" | "price-desc" | "new";

const METALS: { id: MetalFinish; label: string }[] = [
  { id: "titanium", label: "Titanium" },
  { id: "gold", label: "Gold" },
  { id: "rose-gold", label: "Rose gold" },
  { id: "black", label: "Black" },
];

type Props = {
  products: ShopProduct[];
  activeCategory?: ShopCategorySlug;
  id?: string;
};

export function ShopGrid({ products, activeCategory, id }: Props) {
  const [metal, setMetal] = useState<MetalFinish | null>(null);
  const [withStone, setWithStone] = useState<boolean | null>(null);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sort, setSort] = useState<Sort>("featured");

  const list = useMemo(() => {
    let out = shopListings(products.filter((p) => !activeCategory || p.category === activeCategory));
    if (metal) out = out.filter((p) => p.metals.some((m) => m.id === metal));
    if (withStone !== null)
      out = out.filter((p) => p.product.gems.some((g) => g.id !== "none") === withStone);
    if (inStockOnly) out = out.filter((p) => p.inStock);
    const sorted = [...out];
    if (sort === "price-asc") sorted.sort((a, b) => a.price - b.price);
    if (sort === "price-desc") sorted.sort((a, b) => b.price - a.price);
    if (sort === "new") sorted.sort((a, b) => b.product.updatedAt.localeCompare(a.product.updatedAt));
    return sorted;
  }, [products, activeCategory, metal, withStone, inStockOnly, sort]);

  const filterKey = `${activeCategory}|${metal}|${withStone}|${inStockOnly}|${sort}`;
  const hasFilters = metal !== null || withStone !== null || inStockOnly;

  return (
    <section className="shop-grid" id={id} aria-label="Jewelry">
      <nav className="shop-grid__cats" aria-label="Categories">
        <Link href="/shop#collection" className={cn("chip", !activeCategory && "chip--active")} scroll={false}>
          All
        </Link>
        {SHOP_CATEGORIES.map((c) => (
          <Link
            key={c.slug}
            href={shopCategoryHref(c.slug)}
            className={cn("chip", activeCategory === c.slug && "chip--active")}
          >
            {c.label}
          </Link>
        ))}
      </nav>

      <div className="shop-grid__toolbar">
        <div className="shop-grid__filters">
          {METALS.map((m) => (
            <button
              key={m.id}
              type="button"
              className={cn("chip chip--sm", metal === m.id && "chip--active")}
              onClick={() => setMetal((v) => (v === m.id ? null : m.id))}
              aria-pressed={metal === m.id}
            >
              <span className="chip__dot" style={{ background: metalSwatch(m.id) }} />
              {m.label}
            </button>
          ))}
          <span className="shop-grid__divider" aria-hidden />
          <button
            type="button"
            className={cn("chip chip--sm", withStone === true && "chip--active")}
            onClick={() => setWithStone((v) => (v === true ? null : true))}
            aria-pressed={withStone === true}
          >
            With stone
          </button>
          <button
            type="button"
            className={cn("chip chip--sm", withStone === false && "chip--active")}
            onClick={() => setWithStone((v) => (v === false ? null : false))}
            aria-pressed={withStone === false}
          >
            Plain metal
          </button>
          <button
            type="button"
            className={cn("chip chip--sm", inStockOnly && "chip--active")}
            onClick={() => setInStockOnly((v) => !v)}
            aria-pressed={inStockOnly}
          >
            In stock
          </button>
          {hasFilters && (
            <button
              type="button"
              className="shop-grid__clear"
              onClick={() => {
                setMetal(null);
                setWithStone(null);
                setInStockOnly(false);
              }}
            >
              Clear
            </button>
          )}
        </div>
        <label className="shop-grid__sort">
          <span>Sort</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="featured">Featured</option>
            <option value="new">Newest</option>
            <option value="price-asc">Price: low → high</option>
            <option value="price-desc">Price: high → low</option>
          </select>
        </label>
      </div>

      <p className="shop-grid__count" aria-live="polite">
        {list.length} {list.length === 1 ? "piece" : "pieces"}
      </p>

      {list.length === 0 ? (
        <div className="shop-grid__empty">
          <p>
            {products.length === 0
              ? "New pieces are on their way. Check back soon."
              : "No pieces match these filters."}
          </p>
        </div>
      ) : (
        <ul className="shop-grid__list" key={filterKey}>
          {list.map((p, i) => (
            <Reveal as="li" key={p.key} index={i % 8} variant="scale" className="shop-grid__item">
              <ProductCard listing={p} priority={i < 4} />
            </Reveal>
          ))}
        </ul>
      )}
    </section>
  );
}

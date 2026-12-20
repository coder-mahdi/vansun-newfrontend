import type { GemColor, MetalFinish, ShopProduct, ShopVariant } from "@/types/shop";

/** Shipping & tax settings; the live values come from the backend (lib/shop-settings.ts). */
export type ShopSettings = {
  shippingFlat: number;
  /** Orders from this subtotal ship free (0 = never). */
  freeShippingThreshold: number;
  pickupEnabled: boolean;
  taxEnabled: boolean;
  pricesIncludeTax: boolean;
};

export const DEFAULT_SHOP_SETTINGS: ShopSettings = {
  shippingFlat: 8,
  freeShippingThreshold: 100,
  pickupEnabled: true,
  taxEnabled: true,
  pricesIncludeTax: false,
};

export function formatCad(value: number): string {
  return new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}

function matches<T>(axis: T | null, wanted: T | undefined) {
  return axis === null || wanted === undefined || axis === wanted;
}

/** Best variant for a selection; unspecified gauge/size match any. Prefers in-stock, then cheapest. */
export function findVariant(
  product: ShopProduct,
  metal: MetalFinish,
  gem: GemColor,
  gauge?: string,
  size?: string
): ShopVariant | null {
  const list = (product.variants ?? []).filter(
    (v) =>
      matches(v.metal, metal) &&
      matches(v.gem, gem) &&
      matches(v.gauge, gauge) &&
      matches(v.size, size)
  );
  if (list.length === 0) return null;
  return [...list].sort((a, b) => Number(b.inStock) - Number(a.inStock) || a.price - b.price)[0];
}

export function variantPrice(
  product: ShopProduct,
  metal: MetalFinish,
  gem: GemColor,
  gauge?: string,
  size?: string
): number {
  if (product.variants?.length) {
    const v = findVariant(product, metal, gem, gauge, size);
    if (v) return v.price;
  }
  const md = product.metals.find((x) => x.id === metal)?.priceDelta ?? 0;
  const gd = product.gems.find((x) => x.id === gem)?.priceDelta ?? 0;
  return product.price + md + gd;
}

/** Whether a selection can be bought (variants from the backend, else product-level stock). */
export function variantInStock(
  product: ShopProduct,
  metal: MetalFinish,
  gem: GemColor,
  gauge?: string,
  size?: string
): boolean {
  if (!product.inStock) return false;
  if (!product.variants?.length) return true;
  return findVariant(product, metal, gem, gauge, size)?.inStock ?? false;
}

export function shopProductHref(slug: string): string {
  return `/shop/${slug}`;
}

export function shopCategoryHref(slug: string): string {
  return `/shop/category/${slug}`;
}

export function shippingCost(subtotal: number, pickup: boolean, s: ShopSettings) {
  const free = s.freeShippingThreshold > 0 && subtotal >= s.freeShippingThreshold;
  return pickup || subtotal <= 0 || free ? 0 : s.shippingFlat;
}

/**
 * Totals before the backend has quoted the cart. Tax depends on the province and on
 * WooCommerce's tax table, so it stays unknown (null) until the quote arrives.
 */
export function cartTotals(subtotal: number, pickup: boolean, s: ShopSettings) {
  const shipping = shippingCost(subtotal, pickup, s);
  return { subtotal, shipping, tax: null as number | null, total: subtotal + shipping };
}

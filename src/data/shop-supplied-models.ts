/**
 * Supplied 3D models that ship with the site, keyed by product slug (WooCommerce permalink).
 *
 * The normal way to give a product its own model is the "3D model file (HTML)" field in WooCommerce;
 * a model uploaded there always wins over this list. `name` only replaces a title that is still the
 * bare product code ("S02"): a real title in WooCommerce is always shown as is.
 */
import type { ShopProduct } from "@/types/shop";

const SUPPLIED: Record<string, { modelUrl: string; name: string }> = {
  s02: { modelUrl: "/shop-models/arc-floating-navel.json", name: "Arc Floating Navel" },
};

export function withSuppliedModel(product: ShopProduct): ShopProduct {
  const own = Object.hasOwn(SUPPLIED, product.slug) ? SUPPLIED[product.slug] : null;
  if (!own) return product;
  return {
    ...product,
    name: product.name.trim().toLowerCase() === product.slug ? own.name : product.name,
    modelUrl: product.modelUrl ?? own.modelUrl,
  };
}

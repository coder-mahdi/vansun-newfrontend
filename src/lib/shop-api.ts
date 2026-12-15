/**
 * Online jewelry shop data loader.
 *
 * - mock (no `SHOP_API_URL`, local dev only): returns `MOCK_SHOP_PRODUCTS` from `src/data/shop-catalog.ts`.
 *   A production build without `SHOP_API_URL` returns an empty list.
 * - live: `GET {SHOP_API_URL}/products` from the `vansun-shop` WordPress plugin
 *   (`{ items: ShopProduct[] }`, same shape as `src/types/shop.ts`).
 *   Live errors return an empty list (never mock products — they could not be bought).
 */
import { MOCK_SHOP_PRODUCTS, SHOP_CATEGORIES } from "@/data/shop-catalog";
import { withSuppliedModel } from "@/data/shop-supplied-models";
import { isShopBackendLive, isShopMockMode, shopBackendBase, shopBackendFetch } from "@/lib/shop-backend";
import { parseLook } from "@/lib/shop-look";
import type { ShopCategorySlug, ShopProduct } from "@/types/shop";

function isProduct(v: unknown): v is ShopProduct {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.slug === "string" &&
    typeof o.name === "string" &&
    typeof o.price === "number" &&
    typeof o.category === "string" &&
    Array.isArray(o.metals) &&
    Array.isArray(o.gems)
  );
}

/** Uploaded model file: only `<sha1>.json` on the shop backend's own host. */
function modelSource(url: unknown): { url: string; version: string } | null {
  if (typeof url !== "string" || !URL.canParse(url)) return null;
  const u = new URL(url);
  const version = /\/([a-f0-9]{40})\.json$/.exec(u.pathname)?.[1];
  return version && u.host === new URL(shopBackendBase()).host ? { url, version } : null;
}

async function fetchRawProducts(): Promise<ShopProduct[]> {
  const { status, data } = await shopBackendFetch("/products", { revalidate: 60 });
  if (status !== 200) throw new Error(`shop products failed: ${status}`);
  const items = (data as { items?: unknown })?.items;
  return Array.isArray(items) ? items.filter(isProduct) : [];
}

function normalizeProduct(p: ShopProduct): ShopProduct {
  const source = modelSource(p.modelUrl);
  const product = withSuppliedModel({
    ...p,
    modelUrl: source ? `/api/shop/models/${encodeURIComponent(p.slug)}?v=${source.version}` : null,
  });
  // `look` is optional (older plugin versions don't send it): parse it, never reject the product for it
  const look = parseLook(p.look ?? (product.modelUrl ? {} : null), p.model);
  return { ...product, look: look && { ...look, modelUrl: product.modelUrl } };
}

export async function fetchShopProducts(): Promise<ShopProduct[]> {
  if (!isShopBackendLive()) return isShopMockMode() ? MOCK_SHOP_PRODUCTS : [];
  try {
    return (await fetchRawProducts()).map(normalizeProduct);
  } catch (e) {
    console.error("[shop] products:", e);
    return [];
  }
}

export async function fetchShopProduct(slug: string): Promise<ShopProduct | null> {
  const all = await fetchShopProducts();
  return all.find((p) => p.slug === slug) ?? null;
}

/** Where the product's uploaded model lives in WordPress (for the `/api/shop/models` proxy). */
export async function fetchShopModelSource(slug: string) {
  if (!isShopBackendLive()) return null;
  try {
    const product = (await fetchRawProducts()).find((p) => p.slug === slug);
    return product ? modelSource(product.modelUrl) : null;
  } catch (e) {
    console.error("[shop] model source:", e);
    return null;
  }
}

export function getShopCategory(slug: string) {
  return SHOP_CATEGORIES.find((c) => c.slug === slug) ?? null;
}

export function isShopCategorySlug(slug: string): slug is ShopCategorySlug {
  return SHOP_CATEGORIES.some((c) => c.slug === slug);
}

export function relatedProducts(
  all: ShopProduct[],
  product: ShopProduct,
  limit = 4
): ShopProduct[] {
  const same = all.filter((p) => p.slug !== product.slug && p.category === product.category);
  const rest = all.filter((p) => p.slug !== product.slug && p.category !== product.category);
  return [...same, ...rest].slice(0, limit);
}

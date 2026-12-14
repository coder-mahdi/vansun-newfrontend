/**
 * Shop on/off switch (WooCommerce → Vansun Shop → "Show shop on website").
 *
 * - Public: the switch is on (or local mock mode). Nav links, sitemap and /shop pages are visible.
 * - Preview: switch off, but this browser opened the secret preview link from the WP settings page
 *   (Next Draft Mode cookie). Only that browser sees /shop; nav and sitemap stay hidden.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { draftMode } from "next/headers";
import { isShopBackendLive, isShopMockMode, shopBackendFetch } from "@/lib/shop-backend";

export async function isShopPublic(): Promise<boolean> {
  if (!isShopBackendLive()) return isShopMockMode();
  try {
    const { status, data } = await shopBackendFetch("/status", { revalidate: 60 });
    return status === 200 && (data as { visible?: unknown } | null)?.visible === true;
  } catch {
    return false;
  }
}

export async function isShopPreview(): Promise<boolean> {
  try {
    return (await draftMode()).isEnabled;
  } catch {
    return false;
  }
}

export async function canViewShop(): Promise<boolean> {
  const [pub, preview] = await Promise.all([isShopPublic(), isShopPreview()]);
  return pub || preview;
}

/** Same value the plugin prints in its "Preview shop" link: HMAC-SHA256("vansun-shop-preview", api key). */
export function isValidPreviewToken(token: string): boolean {
  const key = (process.env.SHOP_API_KEY ?? "").trim();
  if (!key || !/^[a-f0-9]{64}$/.test(token)) return false;
  const expected = createHmac("sha256", key).update("vansun-shop-preview").digest();
  return timingSafeEqual(expected, Buffer.from(token, "hex"));
}

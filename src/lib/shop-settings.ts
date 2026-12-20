/**
 * Shipping & tax settings of the shop (WooCommerce → Vansun Shop, WooCommerce → Settings → Tax),
 * read from the plugin's public /status. Shown before a cart is quoted; the quote decides the totals.
 */
import { isShopBackendLive, shopBackendFetch } from "@/lib/shop-backend";
import { DEFAULT_SHOP_SETTINGS, type ShopSettings } from "@/lib/shop-format";

const num = (v: unknown, fallback: number) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : fallback);
const bool = (v: unknown, fallback: boolean) => (typeof v === "boolean" ? v : fallback);

export async function fetchShopSettings(): Promise<ShopSettings> {
  if (!isShopBackendLive()) return DEFAULT_SHOP_SETTINGS;
  try {
    const { status, data } = await shopBackendFetch("/status", { revalidate: 60 });
    if (status !== 200 || !data || typeof data !== "object") return DEFAULT_SHOP_SETTINGS;
    const d = data as Record<string, unknown>;
    const D = DEFAULT_SHOP_SETTINGS;
    return {
      shippingFlat: num(d.shippingFlat, D.shippingFlat),
      freeShippingThreshold: num(d.freeShippingThreshold, D.freeShippingThreshold),
      pickupEnabled: bool(d.pickupEnabled, D.pickupEnabled),
      taxEnabled: bool(d.taxEnabled, D.taxEnabled),
      pricesIncludeTax: bool(d.pricesIncludeTax, D.pricesIncludeTax),
    };
  } catch {
    return DEFAULT_SHOP_SETTINGS;
  }
}

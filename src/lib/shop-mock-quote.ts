import { MOCK_SHOP_PRODUCTS } from "@/data/shop-catalog";
import { cartTotals, DEFAULT_SHOP_SETTINGS, variantPrice } from "@/lib/shop-format";
import type { CartLine, ShopQuote } from "@/types/shop";

/** Local stand-in for the backend quote (mock mode only). */
export function mockQuote(lines: Partial<CartLine>[], delivery: "ship" | "pickup"): ShopQuote {
  const out = lines.slice(0, 30).map((l) => {
    const p = MOCK_SHOP_PRODUCTS.find((x) => x.slug === l.slug);
    const qty = Math.max(1, Math.min(10, Number(l.quantity) || 1));
    const unit = p ? variantPrice(p, l.metal ?? "titanium", l.gem ?? "none") : 0;
    return {
      key: String(l.key ?? ""),
      slug: String(l.slug ?? ""),
      quantity: qty,
      unitPrice: unit,
      lineTotal: unit * qty,
      error: !p ? "not_found" : !p.inStock ? "out_of_stock" : null,
    };
  });
  const subtotal = out.filter((l) => !l.error).reduce((n, l) => n + l.lineTotal, 0);
  const t = cartTotals(subtotal, delivery === "pickup", DEFAULT_SHOP_SETTINGS);
  // mock mode only: BC GST + PST, so the checkout shows a tax line while developing
  const tax = Math.round(subtotal * 0.12 * 100) / 100;
  return {
    ok: out.length > 0 && out.every((l) => !l.error),
    currency: "CAD",
    lines: out,
    subtotal,
    shipping: t.shipping,
    tax,
    total: t.total + tax,
    pickupEnabled: true,
    payInStudioEnabled: true,
    acceptingOrders: true,
  };
}

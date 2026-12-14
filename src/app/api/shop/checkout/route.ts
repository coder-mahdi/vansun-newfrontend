import { NextResponse } from "next/server";
import { canViewShop } from "@/lib/shop-visibility";
import { clientIpFrom, isShopBackendLive, isShopMockMode, SHOP_UNAVAILABLE, shopBackendFetch } from "@/lib/shop-backend";
import { mockQuote } from "@/lib/shop-mock-quote";

export const dynamic = "force-dynamic";

/**
 * POST checkout → creates the WooCommerce order.
 * Card: returns { clientSecret, publishableKey, orderId, orderKey } for Stripe Payment Element.
 * Pay in studio: order is reserved (on-hold) and returned directly.
 */
export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  if (!(await canViewShop())) return NextResponse.json(SHOP_UNAVAILABLE, { status: 503 });
  if (!isShopBackendLive()) {
    if (!isShopMockMode()) return NextResponse.json(SHOP_UNAVAILABLE, { status: 503 });
    // Mock mode: no real order or payment.
    const q = mockQuote(Array.isArray(body.lines) ? body.lines : [], body.delivery === "pickup" ? "pickup" : "ship");
    return NextResponse.json({
      orderId: 0,
      orderNumber: `MOCK-${Date.now().toString(36).toUpperCase().slice(-6)}`,
      orderKey: "",
      total: q.total,
      payment: "mock",
    });
  }
  try {
    const { status, data } = await shopBackendFetch("/checkout", {
      method: "POST",
      body,
      clientIp: clientIpFrom(req.headers),
    });
    return NextResponse.json(data, { status });
  } catch (e) {
    console.error("[shop] checkout:", e);
    return NextResponse.json(
      { error: "backend_unavailable", message: "Checkout is unavailable right now. Please try again." },
      { status: 502 }
    );
  }
}

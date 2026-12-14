import { NextResponse } from "next/server";
import { canViewShop } from "@/lib/shop-visibility";
import { clientIpFrom, isShopBackendLive, isShopMockMode, SHOP_UNAVAILABLE, shopBackendFetch } from "@/lib/shop-backend";
import { mockQuote } from "@/lib/shop-mock-quote";

export const dynamic = "force-dynamic";

/** POST { lines, delivery, address? } → server-priced quote. */
export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const lines = Array.isArray(body.lines) ? body.lines.slice(0, 30) : [];
  const delivery = body.delivery === "pickup" ? "pickup" : "ship";

  if (!(await canViewShop())) return NextResponse.json(SHOP_UNAVAILABLE, { status: 503 });
  if (!isShopBackendLive()) {
    if (!isShopMockMode()) return NextResponse.json(SHOP_UNAVAILABLE, { status: 503 });
    return NextResponse.json(mockQuote(lines, delivery));
  }
  try {
    const { status, data } = await shopBackendFetch("/cart/quote", {
      method: "POST",
      body: { lines, delivery, address: body.address ?? {} },
      clientIp: clientIpFrom(req.headers),
    });
    return NextResponse.json(data, { status });
  } catch (e) {
    console.error("[shop] quote:", e);
    return NextResponse.json({ error: "backend_unavailable" }, { status: 502 });
  }
}

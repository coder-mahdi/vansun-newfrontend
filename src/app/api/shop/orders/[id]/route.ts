import { NextResponse } from "next/server";
import { isShopBackendLive, shopBackendFetch } from "@/lib/shop-backend";

export const dynamic = "force-dynamic";

/** GET /api/shop/orders/:id?key=wc_order_… → order status for the confirmation page. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const key = new URL(req.url).searchParams.get("key") ?? "";
  if (!isShopBackendLive() || !/^\d+$/.test(id) || !/^wc_order_[A-Za-z0-9]+$/.test(key)) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  try {
    const { status, data } = await shopBackendFetch(`/orders/${id}`, { query: { key } });
    return NextResponse.json(data, { status });
  } catch (e) {
    console.error("[shop] order:", e);
    return NextResponse.json({ error: "backend_unavailable" }, { status: 502 });
  }
}

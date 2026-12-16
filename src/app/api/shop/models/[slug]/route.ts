import { fetchShopModelUrl } from "@/lib/shop-api";

/**
 * GET ?v=<content hash> → a product's uploaded 3D model data (JSON from the WordPress uploads
 * folder). Proxied so the browser needs no CORS access to the CMS; a version never changes, so
 * responses are cached forever.
 */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const url = await fetchShopModelUrl(slug, new URL(req.url).searchParams.get("v") ?? "");
  if (!url) return new Response(null, { status: 404 });
  try {
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(20_000) });
    if (res.status === 404) return new Response(null, { status: 404 });
    if (!res.ok || !res.body) throw new Error(`model file failed: ${res.status}`);
    return new Response(res.body, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
      },
    });
  } catch (e) {
    console.error("[shop] model:", e);
    return new Response(null, { status: 502 });
  }
}

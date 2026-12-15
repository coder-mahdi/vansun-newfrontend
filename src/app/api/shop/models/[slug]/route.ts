import { fetchShopModelSource } from "@/lib/shop-api";

/**
 * GET → the product's uploaded 3D model data (JSON from the WordPress uploads folder).
 * Proxied so the browser needs no CORS access to the CMS. The `v` query is the file's content
 * hash, so a versioned URL can be cached forever.
 */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const source = await fetchShopModelSource(slug);
  if (!source) return new Response(null, { status: 404 });
  try {
    const res = await fetch(source.url, { cache: "no-store", signal: AbortSignal.timeout(20_000) });
    if (!res.ok || !res.body) throw new Error(`model file failed: ${res.status}`);
    const current = new URL(req.url).searchParams.get("v") === source.version;
    return new Response(res.body, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": current
          ? "public, max-age=31536000, s-maxage=31536000, immutable"
          : "public, max-age=60, s-maxage=60",
      },
    });
  } catch (e) {
    console.error("[shop] model:", e);
    return new Response(null, { status: 502 });
  }
}

/**
 * Server-only connection to the `vansun-shop` WordPress plugin (WooCommerce + Stripe).
 *
 * Env (server, never `NEXT_PUBLIC_`):
 *   SHOP_API_URL=https://cms.vansunstudio.com/wp-json/vansun-shop/v1
 *   SHOP_API_KEY=<WooCommerce → Vansun Shop → Frontend API key>
 *
 * When SHOP_API_URL is not set the shop runs in mock mode (local catalog, simulated checkout),
 * but only in local dev (or with SHOP_MOCK=1). A production deploy without SHOP_API_URL shows
 * an empty shop and refuses checkout, so customers can never "buy" mock products.
 */

export function shopBackendBase(): string {
  return (process.env.SHOP_API_URL ?? "").trim().replace(/\/+$/, "");
}

export function isShopBackendLive(): boolean {
  return shopBackendBase() !== "";
}

/** Mock catalog + simulated checkout: local dev only, never on a production build. */
export function isShopMockMode(): boolean {
  if (isShopBackendLive()) return false;
  return process.env.NODE_ENV !== "production" || process.env.SHOP_MOCK === "1";
}

export const SHOP_UNAVAILABLE = {
  error: "shop_unavailable",
  message: "The online shop isn't open yet. Please check back soon.",
} as const;

type FetchOpts = {
  method?: "GET" | "POST";
  body?: unknown;
  clientIp?: string | null;
  query?: Record<string, string>;
  /** Seconds to cache GETs (Next data cache). 0 = no-store. */
  revalidate?: number;
};

export async function shopBackendFetch(
  path: string,
  { method = "GET", body, clientIp, query, revalidate = 0 }: FetchOpts = {}
): Promise<{ status: number; data: unknown }> {
  const base = shopBackendBase();
  if (!base) throw new Error("SHOP_API_URL is not configured");
  const headers: Record<string, string> = { Accept: "application/json" };
  const key = process.env.SHOP_API_KEY?.trim();
  if (key) headers["X-Vansun-Shop-Key"] = key;
  if (clientIp) headers["X-Vansun-Client-Ip"] = clientIp;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  // URL API keeps query params valid for both `/wp-json/…` and `?rest_route=…` bases
  const url = new URL(`${base}${path}`);
  for (const [k, v] of Object.entries(query ?? {})) url.searchParams.set(k, v);

  const res = await fetch(url, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    ...(method === "GET" && revalidate > 0 ? { next: { revalidate } } : { cache: "no-store" as const }),
  });
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data: res.ok ? data : shopErrorBody(data) };
}

export const SHOP_BACKEND_DOWN = {
  error: "backend_unavailable",
  message: "We couldn't reach the shop just now. Please try again in a minute — nothing was charged.",
} as const;

/**
 * Error bodies reach the shopper as they are, so only the plugin's own errors pass:
 * `{ error, message }` in plain text. WordPress failures (e.g. "Error establishing a database
 * connection", which arrives as HTML inside JSON) become a friendly message.
 */
function shopErrorBody(data: unknown): unknown {
  const d = data as { error?: unknown; message?: unknown } | null;
  const ours = !!d && typeof d === "object" && typeof d.error === "string";
  const plain = d?.message === undefined || (typeof d.message === "string" && !/<[a-z/!]/i.test(d.message));
  return ours && plain ? data : SHOP_BACKEND_DOWN;
}

/** Shopper IP from the incoming request (for backend rate limiting / fraud notes). */
export function clientIpFrom(headers: Headers): string | null {
  const fwd = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || headers.get("x-real-ip") || null;
}

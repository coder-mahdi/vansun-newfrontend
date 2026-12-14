import type { MetadataRoute } from "next";
import { SHOP_CATEGORIES } from "@/data/shop-catalog";
import { fetchBlogSummaries } from "@/lib/blog-api";
import { blogPostHref } from "@/lib/blog-routes";
import { fetchShopProducts } from "@/lib/shop-api";
import { isShopPublic } from "@/lib/shop-visibility";
import { shopCategoryHref, shopProductHref } from "@/lib/shop-format";
import { siteOrigin } from "@/lib/site-url";

type ChangeFrequency = NonNullable<MetadataRoute.Sitemap[number]["changeFrequency"]>;

/**
 * Indexable routes only. Excluded on purpose (noindex / robots disallow):
 * `/shop/cart`, `/shop/checkout*`, `/consent-form/*`, `/staff/*`.
 */
const STATIC_PATHS: Array<{ path: string; changeFrequency: ChangeFrequency; priority: number }> = [
  { path: "", changeFrequency: "weekly", priority: 1 },
  { path: "/shop", changeFrequency: "daily", priority: 0.95 },
  { path: "/book/piercing", changeFrequency: "monthly", priority: 0.9 },
  { path: "/book/tattoo", changeFrequency: "monthly", priority: 0.9 },
  { path: "/about", changeFrequency: "monthly", priority: 0.8 },
  { path: "/services", changeFrequency: "monthly", priority: 0.8 },
  { path: "/piercing/price-list", changeFrequency: "monthly", priority: 0.8 },
  { path: "/blogs", changeFrequency: "weekly", priority: 0.8 },
  { path: "/gallery", changeFrequency: "weekly", priority: 0.75 },
  { path: "/gallery/tattoo", changeFrequency: "weekly", priority: 0.7 },
  { path: "/gallery/piercing", changeFrequency: "weekly", priority: 0.7 },
  { path: "/gallery/jewelry", changeFrequency: "weekly", priority: 0.7 },
  { path: "/terms", changeFrequency: "yearly", priority: 0.3 },
];

function safeDate(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = siteOrigin();
  // a failing CMS must never break the sitemap
  const [summaries, shopPublic] = await Promise.all([
    fetchBlogSummaries().catch(() => []),
    isShopPublic(),
  ]);
  // hidden shop (WP switch off): no /shop URLs at all
  const products = shopPublic ? await fetchShopProducts().catch(() => []) : [];

  const latestProduct = products
    .map((p) => safeDate(p.updatedAt))
    .filter((d): d is Date => Boolean(d))
    .sort((a, b) => b.getTime() - a.getTime())[0];

  const staticEntries: MetadataRoute.Sitemap = STATIC_PATHS.filter(
    ({ path }) => shopPublic || !path.startsWith("/shop")
  ).map(({ path, changeFrequency, priority }) => ({
    url: `${origin}${path}`,
    ...(path === "/shop" && latestProduct ? { lastModified: latestProduct } : {}),
    changeFrequency,
    priority,
  }));

  const categoryEntries: MetadataRoute.Sitemap = SHOP_CATEGORIES.filter((c) =>
    products.some((p) => p.category === c.slug)
  ).map((c) => {
    const last = products
      .filter((p) => p.category === c.slug)
      .map((p) => safeDate(p.updatedAt))
      .filter((d): d is Date => Boolean(d))
      .sort((a, b) => b.getTime() - a.getTime())[0];
    return {
      url: `${origin}${shopCategoryHref(c.slug)}`,
      ...(last ? { lastModified: last } : {}),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    };
  });

  const productEntries: MetadataRoute.Sitemap = products.map((p) => {
    const last = safeDate(p.updatedAt);
    const img = p.images[0];
    return {
      url: `${origin}${shopProductHref(p.slug)}`,
      ...(last ? { lastModified: last } : {}),
      changeFrequency: "weekly" as const,
      priority: p.inStock ? 0.75 : 0.5,
      ...(img?.cmsUrl ? { images: [img.cmsUrl] } : {}),
    };
  });

  const seenBlog = new Set<string>();
  const blogEntries: MetadataRoute.Sitemap = summaries
    .filter((s) => s.slug && !seenBlog.has(s.slug) && seenBlog.add(s.slug))
    .map((s) => {
      const last = safeDate(s.publishedAt);
      return {
        url: `${origin}${blogPostHref(s.slug)}`,
        ...(last ? { lastModified: last } : {}),
        changeFrequency: "monthly" as const,
        priority: 0.6,
      };
    });

  return [...staticEntries, ...categoryEntries, ...productEntries, ...blogEntries];
}

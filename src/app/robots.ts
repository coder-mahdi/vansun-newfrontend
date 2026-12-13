import type { MetadataRoute } from "next";
import { siteOrigin } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  const origin = siteOrigin();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/staff/", "/consent-form/", "/api/", "/shop/cart", "/shop/checkout"],
    },
    sitemap: `${origin}/sitemap.xml`,
    host: origin,
  };
}

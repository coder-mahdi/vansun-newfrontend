/** Public site origin without trailing slash (sitemap, robots, JSON-LD). */
export function siteOrigin(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://vansunstudio.com").replace(/\/$/, "");
}

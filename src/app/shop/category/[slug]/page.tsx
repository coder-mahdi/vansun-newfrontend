import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ShopBreadcrumbs } from "@/components/shop/ShopBreadcrumbs";
import { ShopGrid } from "@/components/shop/ShopGrid";
import { ShopStudioBanner } from "@/components/shop/ShopStudioBanner";
import { SHOP_CATEGORIES } from "@/data/shop-catalog";
import { fetchShopProducts, getShopCategory } from "@/lib/shop-api";
import { shopCategoryHref } from "@/lib/shop-format";

type Props = { params: Promise<{ slug: string }> };

/** Live catalog/stock refresh (ISR). */
export const revalidate = 60;

export const dynamicParams = false;

export function generateStaticParams() {
  return SHOP_CATEGORIES.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const cat = getShopCategory(slug);
  if (!cat) return { title: "Shop" };
  const title = `${cat.label} — Body Jewelry`;
  const description = `Shop ${cat.label.toLowerCase()} in implant-grade titanium and 14k gold at Vansun Studio, Vancouver. ${cat.tagline}, viewable in 3D.`;
  return {
    title,
    description,
    alternates: { canonical: shopCategoryHref(cat.slug) },
    openGraph: { title: `${title} | Vansun Studio`, description, url: shopCategoryHref(cat.slug) },
  };
}

export default async function ShopCategoryPage({ params }: Props) {
  const { slug } = await params;
  const cat = getShopCategory(slug);
  if (!cat) notFound();
  const products = await fetchShopProducts();

  return (
    <>
      <header className="shop-cat-hero">
        <div className="shop-container">
          <ShopBreadcrumbs
            items={[
              { label: "Home", href: "/" },
              { label: "Shop", href: "/shop" },
              { label: cat.label, href: shopCategoryHref(cat.slug) },
            ]}
          />
          <h1 className="shop-cat-hero__title">{cat.label}</h1>
          <p className="shop-cat-hero__lead">{cat.tagline}</p>
        </div>
      </header>
      <div className="shop-container">
        <ShopGrid products={products} activeCategory={cat.slug} />
      </div>
      <ShopStudioBanner />
    </>
  );
}

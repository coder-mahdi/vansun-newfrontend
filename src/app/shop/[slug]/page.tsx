import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductCard } from "@/components/shop/ProductCard";
import { ProductDetail } from "@/components/shop/ProductDetail";
import { Reveal } from "@/components/shop/Reveal";
import { ShopBreadcrumbs } from "@/components/shop/ShopBreadcrumbs";
import { contentImageUrl } from "@/lib/content-assets";
import { fetchShopProduct, fetchShopProducts, getShopCategory, relatedProducts } from "@/lib/shop-api";
import { shopCategoryHref, shopProductHref } from "@/lib/shop-format";
import { shopListing } from "@/lib/shop-listings";
import { siteOrigin } from "@/lib/site-url";

type Props = { params: Promise<{ slug: string }> };

/** Live catalog/stock refresh (ISR). */
export const revalidate = 60;

export async function generateStaticParams() {
  const products = await fetchShopProducts();
  return products.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await fetchShopProduct(slug);
  if (!product) return { title: "Jewelry" };
  const description = `${product.name}: ${product.subtitle.toLowerCase()}. ${product.material}. From $${product.price} CAD at Vansun Studio, Vancouver.`;
  const img = product.images[0];
  return {
    title: product.name,
    description,
    alternates: { canonical: shopProductHref(product.slug) },
    openGraph: {
      title: `${product.name} | Vansun Studio`,
      description,
      url: shopProductHref(product.slug),
      ...(img ? { images: [{ url: contentImageUrl(img.localFile, img.cmsUrl), alt: img.alt }] } : {}),
    },
  };
}

export default async function ShopProductPage({ params }: Props) {
  const { slug } = await params;
  const [product, all] = await Promise.all([fetchShopProduct(slug), fetchShopProducts()]);
  if (!product) notFound();
  const cat = getShopCategory(product.category);
  const related = relatedProducts(all, product);
  const origin = siteOrigin();

  const productSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    sku: product.slug,
    brand: { "@type": "Brand", name: "Vansun Studio" },
    material: product.material,
    ...(product.images.length
      ? { image: product.images.map((i) => contentImageUrl(i.localFile, i.cmsUrl)) }
      : {}),
    offers: {
      "@type": "Offer",
      url: `${origin}${shopProductHref(product.slug)}`,
      priceCurrency: "CAD",
      price: product.price,
      availability: product.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }} />
      <div className="shop-container shop-container--pdp">
        <ShopBreadcrumbs
          items={[
            { label: "Shop", href: "/shop" },
            ...(cat ? [{ label: cat.label, href: shopCategoryHref(cat.slug) }] : []),
            { label: product.name, href: shopProductHref(product.slug) },
          ]}
        />
        <ProductDetail product={product} />
      </div>

      {related.length > 0 && (
        <section className="shop-container shop-related">
          <Reveal className="shop-section-head">
            <p className="shop-section-head__eyebrow">Complete the look</p>
            <h2 className="shop-section-head__title">You may also love</h2>
          </Reveal>
          <ul className="shop-grid__list">
            {related.map((p, i) => (
              <Reveal as="li" key={p.slug} index={i} variant="scale" className="shop-grid__item">
                <ProductCard listing={shopListing(p)} />
              </Reveal>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

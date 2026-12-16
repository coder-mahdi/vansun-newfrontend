import type { Metadata } from "next";
import { ShopCategoryTiles } from "@/components/shop/ShopCategoryTiles";
import { ShopGrid } from "@/components/shop/ShopGrid";
import { ShopHero } from "@/components/shop/ShopHero";
import { ShopHowItWorks, ShopStudioBanner } from "@/components/shop/ShopStudioBanner";
import { fetchShopProducts } from "@/lib/shop-api";
import { shopListings } from "@/lib/shop-listings";

/** Live catalog/stock refresh (ISR). */
export const revalidate = 60;

export const metadata: Metadata = {
  title: "Shop Body Jewelry",
  description:
    "Shop implant-grade titanium and 14k gold body jewelry online from Vansun Studio, Vancouver. Rings, hoops, clickers, studs, labrets and barbells — view every piece in 3D.",
  alternates: { canonical: "/shop" },
  openGraph: {
    title: "Shop Body Jewelry | Vansun Studio",
    description: "Implant-grade titanium & 14k gold body jewelry, explored in 3D.",
    url: "/shop",
  },
};

export default async function ShopPage() {
  const products = await fetchShopProducts();
  const counts = shopListings(products).reduce<Record<string, number>>((acc, { product }) => {
    acc[product.category] = (acc[product.category] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <>
      <ShopHero />
      <ShopHowItWorks />
      <ShopCategoryTiles counts={counts} />
      <div className="shop-container">
        <div className="shop-section-head" id="collection">
          <p className="shop-section-head__eyebrow">The collection</p>
          <h2 className="shop-section-head__title">Every piece, every angle</h2>
          <p className="shop-section-head__lead">Hover a piece to spin it 360°, or switch the metal right on the card.</p>
        </div>
        <ShopGrid products={products} />
      </div>
      <ShopStudioBanner />
    </>
  );
}

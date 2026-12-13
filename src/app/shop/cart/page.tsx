import type { Metadata } from "next";
import { CartPageClient } from "@/components/shop/cart/CartPageClient";

export const metadata: Metadata = {
  title: "Your bag",
  robots: { index: false, follow: true },
};

export default function ShopCartPage() {
  return (
    <div className="shop-container">
      <CartPageClient />
    </div>
  );
}

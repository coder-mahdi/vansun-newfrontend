import type { Metadata } from "next";
import { CheckoutClient } from "@/components/shop/checkout/CheckoutClient";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
};

export default function ShopCheckoutPage() {
  return (
    <div className="shop-container">
      <CheckoutClient />
    </div>
  );
}

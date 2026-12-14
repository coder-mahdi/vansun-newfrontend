import type { Metadata } from "next";
import { RecaptchaV3Provider } from "@/components/recaptcha/RecaptchaV3Provider";
import { CheckoutClient } from "@/components/shop/checkout/CheckoutClient";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
};

export default function ShopCheckoutPage() {
  return (
    <div className="shop-container">
      {/* reCAPTCHA v3 (same site key as booking): only loaded on checkout */}
      <RecaptchaV3Provider>
        <CheckoutClient />
      </RecaptchaV3Provider>
    </div>
  );
}

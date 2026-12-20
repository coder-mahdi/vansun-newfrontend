"use client";

import Link from "next/link";
import { cartTotals, formatCad } from "@/lib/shop-format";
import { useShopSettings } from "../ShopSettingsContext";
import { FreeShippingMeter } from "./CartDrawer";
import { useCart } from "./cart-store";
import { CartLines } from "./CartLines";

export function CartPageClient() {
  const { lines, subtotal, count } = useCart();
  const t = cartTotals(subtotal, false, useShopSettings());

  if (lines.length === 0) {
    return (
      <div className="cart-page__empty">
        <div className="cart-drawer__empty-ring" aria-hidden />
        <h1>Your bag is empty</h1>
        <p>Find something that sparkles.</p>
        <Link href="/shop" className="shop-btn shop-btn--primary">
          Shop jewelry
        </Link>
      </div>
    );
  }

  return (
    <div className="cart-page">
      <div className="cart-page__main">
        <h1 className="cart-page__title">
          Your bag <span>({count})</span>
        </h1>
        <FreeShippingMeter subtotal={subtotal} />
        <CartLines lines={lines} />
      </div>
      <aside className="order-summary">
        <h2>Summary</h2>
        <dl>
          <div>
            <dt>Subtotal</dt>
            <dd>{formatCad(t.subtotal)}</dd>
          </div>
          <div>
            <dt>Shipping</dt>
            <dd>{t.shipping === 0 ? "Free" : formatCad(t.shipping)}</dd>
          </div>
          <div>
            <dt>Tax</dt>
            <dd>At checkout</dd>
          </div>
          <div className="order-summary__total">
            <dt>Total before tax</dt>
            <dd>{formatCad(t.total)}</dd>
          </div>
        </dl>
        <p className="order-summary__note">Shipping within Canada only · free pickup at our studio.</p>
        <Link href="/shop/checkout" className="shop-btn shop-btn--primary shop-btn--block">
          Secure checkout
        </Link>
        <Link href="/shop" className="order-summary__continue">
          ← Continue shopping
        </Link>
      </aside>
    </div>
  );
}

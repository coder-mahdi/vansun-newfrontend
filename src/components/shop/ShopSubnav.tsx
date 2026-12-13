"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/helpers";
import { cartActions, useCart } from "./cart/cart-store";

export function BagIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <path d="M5 8h14l-1.2 12.1a1 1 0 0 1-1 .9H7.2a1 1 0 0 1-1-.9L5 8Z" />
      <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
    </svg>
  );
}

/** Sticky shop bar: section title, quick links, animated bag counter. */
export function ShopSubnav() {
  const { count, pulse } = useCart();
  const pathname = usePathname();
  const inCheckout = pathname.startsWith("/shop/checkout");

  return (
    <div className="shop-subnav">
      <div className="shop-subnav__inner">
        <Link href="/shop" className="shop-subnav__brand">
          <span className="shop-subnav__spark" aria-hidden>✦</span> Vansun Jewelry
        </Link>
        {!inCheckout && (
          <nav className="shop-subnav__links" aria-label="Shop">
            <Link href="/shop#collection" className={cn(pathname === "/shop" && "is-active")}>
              Collection
            </Link>
            <Link href="/book/piercing">Book a fitting</Link>
          </nav>
        )}
        <button
          type="button"
          className="shop-subnav__bag"
          onClick={cartActions.openDrawer}
          aria-label={`Open bag, ${count} items`}
        >
          <BagIcon />
          <span key={pulse} className={cn("shop-subnav__badge", count > 0 && "shop-subnav__badge--on")}>
            {count}
          </span>
        </button>
      </div>
    </div>
  );
}

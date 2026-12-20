"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/helpers";
import { formatCad } from "@/lib/shop-format";
import { useShopSettings } from "../ShopSettingsContext";
import { cartActions, useCart } from "./cart-store";
import { CartLines } from "./CartLines";

export function FreeShippingMeter({ subtotal }: { subtotal: number }) {
  const { freeShippingThreshold: free } = useShopSettings();
  if (free <= 0) return null;
  const pct = Math.min(100, (subtotal / free) * 100);
  const left = free - subtotal;
  return (
    <div className="ship-meter">
      <p className="ship-meter__text">
        {left > 0 ? (
          <>
            You&apos;re <strong>{formatCad(left)}</strong> away from free shipping
          </>
        ) : (
          <>✦ Free shipping unlocked</>
        )}
      </p>
      <div className="ship-meter__track">
        <span className="ship-meter__bar" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

const noop = () => () => {};

export function CartDrawer() {
  // rendered into <body>: inside the page it would sit under the site header's stacking order
  const isClient = useSyncExternalStore(noop, () => true, () => false);
  return isClient ? createPortal(<CartDrawerPanel />, document.body) : null;
}

function CartDrawerPanel() {
  const { lines, drawerOpen, subtotal, count, added } = useCart();
  const pathname = usePathname();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    cartActions.closeDrawer();
  }, [pathname]);

  // open on the piece just added: scroll it into view inside the list
  useEffect(() => {
    if (!drawerOpen || !added) return;
    const box = scrollRef.current;
    const row = box?.querySelector<HTMLElement>(`[data-key="${CSS.escape(added)}"]`);
    if (!box || !row) return;
    box.scrollTo({ top: row.offsetTop - box.offsetTop - 8, behavior: "smooth" });
  }, [drawerOpen, added]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && cartActions.closeDrawer();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [drawerOpen]);

  return (
    <div className={cn("cart-drawer shop-tokens", drawerOpen && "cart-drawer--open")} aria-hidden={!drawerOpen}>
      <button
        type="button"
        className="cart-drawer__scrim"
        aria-label="Close cart"
        tabIndex={drawerOpen ? 0 : -1}
        onClick={cartActions.closeDrawer}
      />
      <aside className="cart-drawer__panel" role="dialog" aria-modal="true" aria-label="Your bag">
        <header className="cart-drawer__head">
          <h2>
            Your bag <span className="cart-drawer__count">{count}</span>
          </h2>
          <button
            type="button"
            className="cart-drawer__close"
            onClick={cartActions.closeDrawer}
            aria-label="Close"
            tabIndex={drawerOpen ? 0 : -1}
          >
            ✕
          </button>
        </header>

        {lines.length === 0 ? (
          <div className="cart-drawer__empty">
            <div className="cart-drawer__empty-ring" aria-hidden />
            <p>Your bag is empty.</p>
            <Link href="/shop" className="shop-btn shop-btn--ghost" onClick={cartActions.closeDrawer}>
              Browse jewelry
            </Link>
          </div>
        ) : (
          <>
            <FreeShippingMeter subtotal={subtotal} />
            <div className="cart-drawer__scroll" ref={scrollRef}>
              {drawerOpen && (
                <CartLines lines={lines} compact highlight={added} onNavigate={cartActions.closeDrawer} />
              )}
            </div>
            <footer className="cart-drawer__foot">
              <div className="cart-drawer__total">
                <span>Subtotal</span>
                <strong>{formatCad(subtotal)}</strong>
              </div>
              <p className="cart-drawer__note">Taxes calculated at checkout. We ship within Canada only.</p>
              <Link href="/shop/checkout" className="shop-btn shop-btn--primary shop-btn--block">
                Checkout
              </Link>
              <Link href="/shop/cart" className="shop-btn shop-btn--ghost shop-btn--block">
                View bag
              </Link>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}

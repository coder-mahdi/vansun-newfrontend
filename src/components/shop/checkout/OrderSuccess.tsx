"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { formatCad } from "@/lib/shop-format";
import type { ShopOrderSummary } from "@/types/shop";
import { cartActions } from "../cart/cart-store";
import { JewelryViewer3D } from "../JewelryViewer3D";

type MockOrder = { order: string; email: string; total: number; delivery: "ship" | "pickup" };

type Props = {
  /** Live: WooCommerce order id + key. */
  id?: string;
  orderKey?: string;
  /** Mock mode order number. */
  mockOrder?: string;
  /** Set by Stripe after a redirect-based payment method. */
  redirectStatus?: string;
};

type State =
  | { kind: "loading" }
  | { kind: "ok"; order: ShopOrderSummary }
  | { kind: "pending"; order: ShopOrderSummary }
  | { kind: "failed" }
  | { kind: "missing" };

const POLL_MS = 2000;
const POLL_MAX = 8;

function useLiveOrder(id?: string, key?: string, redirectStatus?: string): State {
  const [state, setState] = useState<State>({ kind: "loading" });
  const failed = redirectStatus === "failed";

  useEffect(() => {
    if (!id || !key || failed) return;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout>;
    let stop = false;
    const load = async () => {
      tries += 1;
      try {
        const res = await fetch(`/api/shop/orders/${id}?key=${encodeURIComponent(key)}`, { cache: "no-store" });
        if (res.status === 404) {
          if (!stop) setState({ kind: "missing" });
          return;
        }
        const data = (await res.json()) as { order?: ShopOrderSummary };
        const order = data.order;
        if (!order || stop) return;
        const done = order.paid || order.status === "on-hold" || order.status === "processing" || order.status === "completed";
        if (done) {
          cartActions.clear();
          setState({ kind: "ok", order });
          return;
        }
        if (order.status === "failed" || order.status === "cancelled") {
          setState({ kind: "failed" });
          return;
        }
        // Stripe webhook may take a moment
        setState({ kind: "pending", order });
        if (tries < POLL_MAX) timer = setTimeout(load, POLL_MS);
      } catch {
        if (tries < POLL_MAX && !stop) timer = setTimeout(load, POLL_MS);
      }
    };
    load();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [id, key, failed]);

  return failed ? { kind: "failed" } : state;
}

export function OrderSuccess({ id, orderKey, mockOrder, redirectStatus }: Props) {
  const live = Boolean(id && orderKey);
  const liveState = useLiveOrder(id, orderKey, redirectStatus);

  // mock mode: summary saved by the checkout in sessionStorage
  const raw = useSyncExternalStore(
    () => () => {},
    () => sessionStorage.getItem("vansun-last-order"),
    () => null
  );
  const mock = useMemo<MockOrder | null>(() => {
    try {
      const parsed = raw ? (JSON.parse(raw) as MockOrder) : null;
      return parsed?.order === mockOrder ? parsed : null;
    } catch {
      return null;
    }
  }, [raw, mockOrder]);

  if (live && liveState.kind === "failed") {
    return (
      <div className="order-success order-success--failed">
        <h1>Payment didn&apos;t go through</h1>
        <p className="order-success__meta">Your card was not charged. Your bag is still saved — you can try again.</p>
        <div className="order-success__ctas">
          <Link href="/shop/checkout" className="shop-btn shop-btn--primary">
            Back to checkout
          </Link>
        </div>
      </div>
    );
  }
  if (live && liveState.kind === "missing") {
    return (
      <div className="order-success order-success--failed">
        <h1>We couldn&apos;t find that order</h1>
        <div className="order-success__ctas">
          <Link href="/shop" className="shop-btn shop-btn--primary">
            Back to shop
          </Link>
        </div>
      </div>
    );
  }

  const order = live && (liveState.kind === "ok" || liveState.kind === "pending") ? liveState.order : null;
  const confirming = live && (liveState.kind === "loading" || liveState.kind === "pending");
  const number = order?.number ?? mockOrder ?? "—";
  const email = order?.email ?? mock?.email;
  const total = order?.total ?? mock?.total;
  const pickup = (order?.delivery ?? mock?.delivery) === "pickup";
  const payInStudio = order?.paymentMethod === "in-studio";

  return (
    <div className="order-success">
      {!confirming && (
        <div className="order-success__sparkles" aria-hidden>
          {Array.from({ length: 14 }).map((_, i) => (
            <span key={i} style={{ "--i": i } as React.CSSProperties} />
          ))}
        </div>
      )}
      <div className="order-success__ring">
        <JewelryViewer3D kind="ring" metal="gold" gem="clear" interactive={false} />
      </div>
      {confirming ? (
        <>
          <h1>Confirming your payment…</h1>
          <p className="order-success__meta">This usually takes a few seconds. Please don&apos;t close this page.</p>
        </>
      ) : (
        <>
          <svg className="order-success__check" viewBox="0 0 52 52" aria-hidden>
            <circle cx="26" cy="26" r="24" />
            <path d="M15 27l7 7 15-15" />
          </svg>
          <h1>{payInStudio ? "Reserved — see you soon." : "Thank you — it's yours."}</h1>
          <p className="order-success__order">
            Order <strong>#{number}</strong>
          </p>
          {email && (
            <p className="order-success__meta">
              A confirmation is on its way to <strong>{email}</strong>
              {typeof total === "number" && <> · Total {formatCad(total)}</>}.{" "}
              {payInStudio
                ? "Pay when you pick it up — we'll text you when it's ready."
                : pickup
                  ? "We'll text you when it's ready for pickup."
                  : "We'll email tracking once it ships."}
            </p>
          )}
          <div className="order-success__ctas">
            <Link href="/shop" className="shop-btn shop-btn--primary">
              Keep shopping
            </Link>
            <Link href="/book/piercing" className="shop-btn shop-btn--ghost">
              Book a piercing
            </Link>
          </div>
        </>
      )}
    </div>
  );
}

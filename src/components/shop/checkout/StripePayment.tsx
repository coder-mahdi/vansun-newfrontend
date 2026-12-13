"use client";

import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import { useMemo, useState } from "react";
import { cn } from "@/lib/helpers";
import { formatCad } from "@/lib/shop-format";

const stripeCache = new Map<string, Promise<Stripe | null>>();
function getStripe(publishableKey: string) {
  if (!stripeCache.has(publishableKey)) stripeCache.set(publishableKey, loadStripe(publishableKey));
  return stripeCache.get(publishableKey)!;
}

type Props = {
  clientSecret: string;
  publishableKey: string;
  total: number;
  returnUrl: string;
  email: string;
  onBack: () => void;
};

function PayForm({ total, returnUrl, email, onBack }: Omit<Props, "clientSecret" | "publishableKey">) {
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const pay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;
    setBusy(true);
    setError(null);
    const { error: err } = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: returnUrl, receipt_email: email },
    });
    // Only reached when confirmation fails immediately (otherwise Stripe redirects).
    if (err) setError(err.message ?? "Payment failed. Please try another card.");
    setBusy(false);
  };

  return (
    <form className="stripe-pay" onSubmit={pay}>
      <div className={cn("stripe-pay__element", ready && "is-ready")}>
        <PaymentElement onReady={() => setReady(true)} options={{ layout: "tabs" }} />
      </div>
      {error && (
        <p className="stripe-pay__error" role="alert">
          {error}
        </p>
      )}
      <div className="checkout__nav">
        <button type="button" className="shop-btn shop-btn--ghost" onClick={onBack} disabled={busy}>
          ← Edit details
        </button>
        <button
          type="submit"
          className={cn("shop-btn shop-btn--primary", busy && "is-loading")}
          disabled={!stripe || !ready || busy}
        >
          {busy ? "Processing…" : `Pay ${formatCad(total)}`}
        </button>
      </div>
      <p className="stripe-pay__secure">🔒 Payments are processed securely by Stripe. We never see your card details.</p>
    </form>
  );
}

export function StripePayment({ clientSecret, publishableKey, ...rest }: Props) {
  const stripePromise = useMemo(() => getStripe(publishableKey), [publishableKey]);
  return (
    <Elements
      stripe={stripePromise}
      options={{
        clientSecret,
        appearance: {
          theme: "stripe",
          variables: {
            colorPrimary: "#3d2c00",
            colorText: "#1c1406",
            colorBackground: "#ffffff",
            borderRadius: "12px",
            fontFamily: "Lato, system-ui, sans-serif",
          },
        },
      }}
    >
      <PayForm {...rest} />
    </Elements>
  );
}

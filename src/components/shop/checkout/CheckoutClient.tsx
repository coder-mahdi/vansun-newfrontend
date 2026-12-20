"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useGoogleReCaptcha } from "react-google-recaptcha-v3";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { cn } from "@/lib/helpers";
import { RECAPTCHA_SITE_KEY } from "@/lib/recaptcha";
import { cartTotals, formatCad, shippingCost } from "@/lib/shop-format";
import type { CartLine, ShopQuote } from "@/types/shop";
import { cartActions, useCart } from "../cart/cart-store";
import { CartLines } from "../cart/CartLines";
import { useShopSettings } from "../ShopSettingsContext";
import { StripePayment } from "./StripePayment";

const schema = z
  .object({
    email: z.string().email("Enter a valid email"),
    phone: z.string().min(7, "Enter a phone number"),
    firstName: z.string().min(1, "Required"),
    lastName: z.string().min(1, "Required"),
    delivery: z.enum(["ship", "pickup"]),
    address: z.string().optional(),
    apartment: z.string().optional(),
    city: z.string().optional(),
    province: z.string().optional(),
    postal: z.string().optional(),
    payment: z.enum(["card", "in-studio"]),
    notes: z.string().max(500).optional(),
    newsletter: z.boolean().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.delivery !== "ship") return;
    if (!v.address?.trim()) ctx.addIssue({ code: "custom", path: ["address"], message: "Required" });
    if (!v.city?.trim()) ctx.addIssue({ code: "custom", path: ["city"], message: "Required" });
    if (!v.province?.trim()) ctx.addIssue({ code: "custom", path: ["province"], message: "Required" });
    if (!/^[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d$/.test(v.postal?.trim() ?? ""))
      ctx.addIssue({ code: "custom", path: ["postal"], message: "Use a Canadian postal code (V6Z 1M1)" });
  });

type FormValues = z.infer<typeof schema>;

const STEPS = ["Details", "Delivery", "Payment"] as const;
const STEP_FIELDS: (keyof FormValues)[][] = [
  ["email", "phone", "firstName", "lastName"],
  ["delivery", "address", "city", "province", "postal"],
  ["payment"],
];

type CardPayment = {
  clientSecret: string;
  publishableKey: string;
  total: number;
  orderId: number;
  orderKey: string;
  email: string;
};

const LINE_ERROR: Record<string, string> = {
  not_found: "is no longer available",
  variant_unavailable: "is not available in this option",
  out_of_stock: "is sold out",
  insufficient_stock: "has fewer pieces in stock than you selected",
  not_purchasable: "can't be ordered right now",
};

/** Only what the backend needs to re-price each line. */
function wireLines(lines: CartLine[]) {
  return lines.map(({ key, slug, metal, gem, gauge, size, quantity }) => ({ key, slug, metal, gem, gauge, size, quantity }));
}

/** Server-priced totals, refreshed when the bag, delivery method or province changes. */
function useQuote(lines: CartLine[], delivery: "ship" | "pickup", province: string | undefined) {
  const [quote, setQuote] = useState<ShopQuote | null>(null);
  const [failedSig, setFailedSig] = useState<string | null>(null);
  const sig = JSON.stringify([wireLines(lines), delivery, province]);
  useEffect(() => {
    if (lines.length === 0) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch("/api/shop/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lines: wireLines(lines), delivery, address: { province } }),
        signal: ctrl.signal,
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((q: ShopQuote | null) => {
          if (q && Array.isArray(q.lines)) {
            setQuote(q);
            setFailedSig(null);
          } else setFailedSig(sig);
        })
        .catch((e: unknown) => {
          if ((e as { name?: string })?.name !== "AbortError") setFailedSig(sig);
        });
    }, 350);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
    // `sig` captures lines/delivery/province by value
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);
  return { quote, failed: failedSig === sig };
}

const PROVINCES = ["BC", "AB", "SK", "MB", "ON", "QC", "NB", "NS", "PE", "NL", "YT", "NT", "NU"];

export function CheckoutClient() {
  const { lines, subtotal } = useCart();
  const router = useRouter();
  const { executeRecaptcha } = useGoogleReCaptcha();
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [placing, setPlacing] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [card, setCard] = useState<CardPayment | null>(null);

  const {
    register,
    handleSubmit,
    trigger,
    control,
    setError,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { delivery: "ship", payment: "card", province: "BC", newsletter: true },
    mode: "onTouched",
  });

  const delivery = useWatch({ control, name: "delivery" });
  const payment = useWatch({ control, name: "payment" });
  const province = useWatch({ control, name: "province" });
  const { quote, failed: quoteFailed } = useQuote(lines, delivery, province);
  const settings = useShopSettings();
  const local = cartTotals(subtotal, delivery === "pickup", settings);
  // server quote is the source of truth (incl. tax from WooCommerce); local math only while it loads
  const t = quote ? { subtotal: quote.subtotal, shipping: quote.shipping, tax: quote.tax, total: quote.total } : local;
  const shipPrice = delivery === "ship" ? t.shipping : shippingCost(subtotal, false, settings);
  const problems = (quote?.lines ?? []).filter((l) => l.error);
  const pickupEnabled = quote?.pickupEnabled ?? settings.pickupEnabled;
  const payInStudio = delivery === "pickup" && (quote?.payInStudioEnabled ?? true);
  const closed = quote ? !quote.acceptingOrders : false;

  useEffect(() => {
    if (!payInStudio && payment === "in-studio") setValue("payment", "card");
  }, [payInStudio, payment, setValue]);

  const go = async (next: number) => {
    if (next > step) {
      const ok = await trigger(STEP_FIELDS[step]);
      if (!ok) return;
    }
    setDir(next > step ? 1 : -1);
    setStep(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const onSubmit = async (values: FormValues) => {
    setPlacing(true);
    setSubmitError(null);
    try {
      // reCAPTCHA v3: fresh token per attempt (tokens are single-use, valid ~2 min); verified by WordPress
      let recaptchaToken: string | null = null;
      if (RECAPTCHA_SITE_KEY) {
        if (!executeRecaptcha) {
          setSubmitError("The security check is still loading. Please try again in a moment.");
          return;
        }
        try {
          recaptchaToken = await executeRecaptcha("shop_checkout");
        } catch {
          recaptchaToken = null;
        }
        if (!recaptchaToken) {
          setSubmitError("Could not verify reCAPTCHA. Please refresh the page and try again.");
          return;
        }
      }

      const res = await fetch("/api/shop/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer: {
            email: values.email,
            phone: values.phone,
            firstName: values.firstName,
            lastName: values.lastName,
            newsletter: values.newsletter,
          },
          delivery: values.delivery,
          address: {
            line1: values.address,
            line2: values.apartment,
            city: values.city,
            province: values.province,
            postal: values.postal,
          },
          notes: values.notes,
          payment: values.payment,
          lines: wireLines(lines),
          recaptchaToken,
        }),
      });
      const data = (await res.json().catch(() => null)) ?? {};

      if (res.status === 422 && data.fields) {
        const map: Record<string, keyof FormValues> = { address: "address", postal: "postal", province: "province", city: "city" };
        let first = 2;
        for (const [k, v] of Object.entries(data.fields as Record<string, string>)) {
          const field = (map[k] ?? k) as keyof FormValues;
          setError(field, { message: v === "required" ? "Required" : "Please check this field" });
          first = Math.min(first, STEP_FIELDS.findIndex((f) => f.includes(field)) >= 0 ? STEP_FIELDS.findIndex((f) => f.includes(field)) : 2);
        }
        setDir(-1);
        setStep(first);
        return;
      }
      if (!res.ok) {
        setSubmitError(data.message ?? "We couldn't place your order. Please try again.");
        return;
      }

      if (data.payment === "card") {
        setCard({
          clientSecret: data.clientSecret,
          publishableKey: data.publishableKey,
          total: data.total,
          orderId: data.orderId,
          orderKey: data.orderKey,
          email: values.email,
        });
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      if (data.payment === "mock") {
        try {
          sessionStorage.setItem(
            "vansun-last-order",
            JSON.stringify({ order: data.orderNumber, email: values.email, total: data.total, delivery: values.delivery })
          );
        } catch {
          /* ignore */
        }
        cartActions.clear();
        router.push(`/shop/checkout/success?order=${encodeURIComponent(data.orderNumber)}`);
        return;
      }

      // pay in studio: order is reserved
      router.push(`/shop/checkout/success?id=${data.orderId}&key=${encodeURIComponent(data.orderKey)}`);
    } catch {
      setSubmitError("Network error. Please check your connection and try again.");
    } finally {
      setPlacing(false);
    }
  };

  if (lines.length === 0 && !placing) {
    return (
      <div className="cart-page__empty">
        <div className="cart-drawer__empty-ring" aria-hidden />
        <h1>Nothing to check out yet</h1>
        <Link href="/shop" className="shop-btn shop-btn--primary">
          Shop jewelry
        </Link>
      </div>
    );
  }

  const err = (k: keyof FormValues) =>
    errors[k]?.message ? <span className="field__error">{String(errors[k]?.message)}</span> : null;

  return (
    <div className="checkout">
      {card ? (
        <div className="checkout__form">
          <h1 className="checkout__title">Payment</h1>
          <p className="checkout__pay-intro">Order total {formatCad(card.total)}. Choose how you&apos;d like to pay.</p>
          <StripePayment
            clientSecret={card.clientSecret}
            publishableKey={card.publishableKey}
            total={card.total}
            email={card.email}
            returnUrl={`${window.location.origin}/shop/checkout/success?id=${card.orderId}&key=${encodeURIComponent(card.orderKey)}`}
            onBack={() => {
              // the unpaid pending order is cancelled automatically by WooCommerce
              setCard(null);
              setDir(-1);
              setStep(2);
            }}
          />
        </div>
      ) : (
      <form className="checkout__form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <h1 className="checkout__title">Checkout</h1>
        {closed && (
          <p className="checkout__alert" role="alert">Online orders are paused right now. Please check back soon.</p>
        )}
        {problems.length > 0 && (
          <div className="checkout__alert" role="alert">
            {problems.map((pr) => {
              const line = lines.find((l) => l.key === pr.key);
              return (
                <p key={pr.key}>
                  <strong>{line?.name ?? pr.slug}</strong> {LINE_ERROR[pr.error ?? ""] ?? "is unavailable"}.{" "}
                  {line && (
                    <button type="button" onClick={() => cartActions.remove(line.key)}>
                      Remove
                    </button>
                  )}
                </p>
              );
            })}
          </div>
        )}

        <ol className="checkout__steps">
          {STEPS.map((s, i) => (
            <li key={s} className={cn(i === step && "is-current", i < step && "is-done")}>
              <button type="button" onClick={() => i < step && go(i)} disabled={i > step}>
                <span className="checkout__step-num">{i < step ? "✓" : i + 1}</span>
                {s}
              </button>
            </li>
          ))}
          <span className="checkout__steps-bar" style={{ width: `${(step / (STEPS.length - 1)) * 100}%` }} />
        </ol>

        <div key={step} className={cn("checkout__panel", dir === 1 ? "checkout__panel--fwd" : "checkout__panel--back")}>
          {step === 0 && (
            <fieldset className="checkout__fieldset">
              <legend>Contact</legend>
              <div className="field-grid">
                <label className="field field--full">
                  <span>Email</span>
                  <input type="email" autoComplete="email" {...register("email")} />
                  {err("email")}
                </label>
                <label className="field">
                  <span>First name</span>
                  <input autoComplete="given-name" {...register("firstName")} />
                  {err("firstName")}
                </label>
                <label className="field">
                  <span>Last name</span>
                  <input autoComplete="family-name" {...register("lastName")} />
                  {err("lastName")}
                </label>
                <label className="field field--full">
                  <span>Phone</span>
                  <input type="tel" autoComplete="tel" {...register("phone")} />
                  {err("phone")}
                </label>
                <label className="check field--full">
                  <input type="checkbox" {...register("newsletter")} />
                  <span>Email me new drops and studio news</span>
                </label>
              </div>
            </fieldset>
          )}

          {step === 1 && (
            <fieldset className="checkout__fieldset">
              <legend>Delivery</legend>
              <div className="option-cards">
                <label className={cn("option-card", delivery === "ship" && "option-card--active")}>
                  <input type="radio" value="ship" {...register("delivery")} />
                  <strong>Ship to me</strong>
                  <span>{shipPrice === 0 ? "Free" : formatCad(shipPrice)} · 2–5 business days · Canada only</span>
                </label>
                {pickupEnabled && (
                  <label className={cn("option-card", delivery === "pickup" && "option-card--active")}>
                    <input type="radio" value="pickup" {...register("delivery")} />
                    <strong>Pick up in studio</strong>
                    <span>Free · 1007 Granville St, Vancouver</span>
                  </label>
                )}
              </div>
              <div className={cn("checkout__collapse", delivery === "ship" && "checkout__collapse--open")}>
                <p className="checkout__ship-note">We ship within Canada only.</p>
                <div className="field-grid">
                  <label className="field field--full">
                    <span>Address</span>
                    <input autoComplete="address-line1" {...register("address")} />
                    {err("address")}
                  </label>
                  <label className="field field--full">
                    <span>Apartment, suite (optional)</span>
                    <input autoComplete="address-line2" {...register("apartment")} />
                  </label>
                  <label className="field field--third">
                    <span>City</span>
                    <input autoComplete="address-level2" {...register("city")} />
                    {err("city")}
                  </label>
                  <label className="field field--third">
                    <span>Province</span>
                    <select autoComplete="address-level1" {...register("province")}>
                      {PROVINCES.map((p) => (
                        <option key={p}>{p}</option>
                      ))}
                    </select>
                  </label>
                  <label className="field field--third">
                    <span>Postal code</span>
                    <input autoComplete="postal-code" {...register("postal")} />
                    {err("postal")}
                  </label>
                </div>
              </div>
              <label className="field field--full">
                <span>Order notes (optional)</span>
                <textarea rows={3} {...register("notes")} />
              </label>
            </fieldset>
          )}

          {step === 2 && (
            <fieldset className="checkout__fieldset">
              <legend>Payment</legend>
              <div className="option-cards">
                <label className={cn("option-card", payment === "card" && "option-card--active")}>
                  <input type="radio" value="card" {...register("payment")} />
                  <strong>Credit / debit card</strong>
                  <span>Visa · Mastercard · Amex · Apple Pay</span>
                </label>
                {payInStudio && (
                  <label className={cn("option-card", payment === "in-studio" && "option-card--active")}>
                    <input type="radio" value="in-studio" {...register("payment")} />
                    <strong>Pay in studio</strong>
                    <span>Reserve now, pay at pickup</span>
                  </label>
                )}
              </div>
              {payment === "card" && (
                <div className="checkout__pay-slot">
                  <span className="checkout__lock" aria-hidden>🔒</span>
                  <p>You&apos;ll enter your card details on the next screen, securely through Stripe. We never see them.</p>
                </div>
              )}
              <div className="checkout__review">
                <h3>Review</h3>
                <CartLines lines={lines} compact readOnly />
              </div>
            </fieldset>
          )}
        </div>

        <div className="checkout__nav">
          {step > 0 ? (
            <button type="button" className="shop-btn shop-btn--ghost" onClick={() => go(step - 1)}>
              ← Back
            </button>
          ) : (
            <Link href="/shop/cart" className="shop-btn shop-btn--ghost">
              ← Bag
            </Link>
          )}
          {step < STEPS.length - 1 ? (
            <button type="button" className="shop-btn shop-btn--primary" onClick={() => go(step + 1)}>
              Continue
            </button>
          ) : (
            <button
              type="submit"
              className={cn("shop-btn shop-btn--primary", placing && "is-loading")}
              disabled={placing || closed || problems.length > 0}
            >
              {placing
                ? "Placing order…"
                : payment === "card"
                  ? `Continue to payment · ${formatCad(t.total)}`
                  : `Reserve order · ${formatCad(t.total)}`}
            </button>
          )}
        </div>
        {submitError && (
          <p className="checkout__alert" role="alert">
            {submitError}
          </p>
        )}
      </form>
      )}

      <aside className="order-summary order-summary--sticky">
        <h2>Order summary</h2>
        <CartLines lines={lines} compact readOnly />
        <dl>
          <div>
            <dt>Subtotal</dt>
            <dd>{formatCad(t.subtotal)}</dd>
          </div>
          <div>
            <dt>{delivery === "pickup" ? "Pickup" : "Shipping"}</dt>
            <dd key={t.shipping} className="order-summary__flash">
              {t.shipping === 0 ? "Free" : formatCad(t.shipping)}
            </dd>
          </div>
          <div>
            <dt>Tax</dt>
            <dd>{t.tax !== null ? formatCad(t.tax) : quoteFailed ? "At payment" : "Calculating…"}</dd>
          </div>
          <div className="order-summary__total">
            <dt>{t.tax === null ? "Total before tax" : "Total"}</dt>
            <dd key={t.total} className="order-summary__flash">
              {formatCad(t.total)}
            </dd>
          </div>
        </dl>
      </aside>
    </div>
  );
}

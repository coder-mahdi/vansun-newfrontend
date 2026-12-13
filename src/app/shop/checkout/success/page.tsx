import type { Metadata } from "next";
import { OrderSuccess } from "@/components/shop/checkout/OrderSuccess";

export const metadata: Metadata = {
  title: "Order confirmation",
  robots: { index: false, follow: false },
};

type Props = {
  searchParams: Promise<{ id?: string; key?: string; order?: string; redirect_status?: string }>;
};

export default async function ShopOrderSuccessPage({ searchParams }: Props) {
  const sp = await searchParams;
  const id = /^\d+$/.test(sp.id ?? "") ? sp.id : undefined;
  const key = /^wc_order_[A-Za-z0-9]+$/.test(sp.key ?? "") ? sp.key : undefined;
  const mockOrder = (sp.order ?? "").replace(/[^A-Z0-9-]/gi, "").slice(0, 24) || undefined;
  const redirectStatus = sp.redirect_status === "failed" ? "failed" : undefined;

  return (
    <div className="shop-container">
      <OrderSuccess id={id} orderKey={key} mockOrder={mockOrder} redirectStatus={redirectStatus} />
    </div>
  );
}

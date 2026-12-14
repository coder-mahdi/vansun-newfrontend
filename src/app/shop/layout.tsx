import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { CartDrawer } from "@/components/shop/cart/CartDrawer";
import { ShopPreviewBar } from "@/components/shop/ShopPreviewBar";
import { ShopSubnav } from "@/components/shop/ShopSubnav";
import { isShopPreview, isShopPublic } from "@/lib/shop-visibility";

export default async function ShopLayout({ children }: { children: ReactNode }) {
  const [pub, preview] = await Promise.all([isShopPublic(), isShopPreview()]);
  if (!pub && !preview) notFound();

  return (
    <div className="shop">
      {!pub && <ShopPreviewBar />}
      <ShopSubnav />
      {children}
      <CartDrawer />
    </div>
  );
}

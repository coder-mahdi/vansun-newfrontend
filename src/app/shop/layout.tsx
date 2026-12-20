import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { CartDrawer } from "@/components/shop/cart/CartDrawer";
import { ShopPreviewBar } from "@/components/shop/ShopPreviewBar";
import { ShopSettingsProvider } from "@/components/shop/ShopSettingsContext";
import { ShopSubnav } from "@/components/shop/ShopSubnav";
import { fetchShopSettings } from "@/lib/shop-settings";
import { isShopPreview, isShopPublic } from "@/lib/shop-visibility";

export default async function ShopLayout({ children }: { children: ReactNode }) {
  const [pub, preview, settings] = await Promise.all([isShopPublic(), isShopPreview(), fetchShopSettings()]);
  if (!pub && !preview) notFound();

  return (
    <ShopSettingsProvider value={settings}>
      <div className="shop">
        {!pub && <ShopPreviewBar />}
        <ShopSubnav />
        {children}
        <CartDrawer />
      </div>
    </ShopSettingsProvider>
  );
}

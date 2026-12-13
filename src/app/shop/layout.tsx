import type { ReactNode } from "react";
import { CartDrawer } from "@/components/shop/cart/CartDrawer";
import { ShopSubnav } from "@/components/shop/ShopSubnav";

export default function ShopLayout({ children }: { children: ReactNode }) {
  return (
    <div className="shop">
      <ShopSubnav />
      {children}
      <CartDrawer />
    </div>
  );
}

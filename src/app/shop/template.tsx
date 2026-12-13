import type { ReactNode } from "react";

/** Re-mounts on every shop navigation → CSS page-enter transition. */
export default function ShopTemplate({ children }: { children: ReactNode }) {
  return <div className="shop-page-enter">{children}</div>;
}

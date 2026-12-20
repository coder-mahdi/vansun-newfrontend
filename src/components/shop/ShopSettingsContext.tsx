"use client";

import { createContext, useContext, type ReactNode } from "react";
import { DEFAULT_SHOP_SETTINGS, type ShopSettings } from "@/lib/shop-format";

const Ctx = createContext<ShopSettings>(DEFAULT_SHOP_SETTINGS);

export function ShopSettingsProvider({ value, children }: { value: ShopSettings; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Shipping / tax settings from the backend (defaults while none are known). */
export function useShopSettings() {
  return useContext(Ctx);
}

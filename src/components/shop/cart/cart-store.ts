"use client";

/**
 * Tiny client cart store (localStorage + useSyncExternalStore).
 * When the commerce backend exists, swap `persist`/`load` for API calls; the hook API stays the same.
 */
import { useSyncExternalStore } from "react";
import type { CartLine } from "@/types/shop";

const STORAGE_KEY = "vansun-shop-cart-v1";

type State = { lines: CartLine[]; drawerOpen: boolean; pulse: number };

const EMPTY: State = { lines: [], drawerOpen: false, pulse: 0 };
let state: State = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const lines = raw ? (JSON.parse(raw) as CartLine[]) : [];
    if (Array.isArray(lines)) state = { ...state, lines };
  } catch {
    /* corrupted storage — start empty */
  }
  window.addEventListener("storage", (e) => {
    if (e.key !== STORAGE_KEY) return;
    try {
      state = { ...state, lines: e.newValue ? JSON.parse(e.newValue) : [] };
      emit();
    } catch {
      /* ignore */
    }
  });
}

function emit() {
  listeners.forEach((l) => l());
}

function set(next: Partial<State>) {
  state = { ...state, ...next };
  if (next.lines) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.lines));
    } catch {
      /* quota / private mode */
    }
  }
  emit();
}

function subscribe(l: () => void) {
  load();
  listeners.add(l);
  // first subscribe may have loaded persisted lines
  queueMicrotask(l);
  return () => listeners.delete(l);
}

export function useCart() {
  const s = useSyncExternalStore(
    subscribe,
    () => state,
    () => EMPTY
  );
  const count = s.lines.reduce((n, l) => n + l.quantity, 0);
  const subtotal = s.lines.reduce((n, l) => n + l.unitPrice * l.quantity, 0);
  return { ...s, count, subtotal };
}

export function lineKey(l: Pick<CartLine, "slug" | "metal" | "gem" | "gauge" | "size">) {
  return [l.slug, l.metal, l.gem, l.gauge, l.size].join("|");
}

export const cartActions = {
  add(line: Omit<CartLine, "key">, openDrawer = true) {
    load();
    const key = lineKey(line);
    const existing = state.lines.find((l) => l.key === key);
    const lines = existing
      ? state.lines.map((l) =>
          // take name, price and 3D look from the product as it is now, not from the saved line
          l.key === key ? { ...line, key, quantity: Math.min(10, l.quantity + line.quantity) } : l
        )
      : [...state.lines, { ...line, key }];
    set({ lines, drawerOpen: openDrawer ? true : state.drawerOpen, pulse: state.pulse + 1 });
  },
  setQuantity(key: string, quantity: number) {
    const lines =
      quantity <= 0
        ? state.lines.filter((l) => l.key !== key)
        : state.lines.map((l) => (l.key === key ? { ...l, quantity: Math.min(10, quantity) } : l));
    set({ lines });
  },
  remove(key: string) {
    set({ lines: state.lines.filter((l) => l.key !== key) });
  },
  clear() {
    set({ lines: [] });
  },
  openDrawer() {
    set({ drawerOpen: true });
  },
  closeDrawer() {
    set({ drawerOpen: false });
  },
};

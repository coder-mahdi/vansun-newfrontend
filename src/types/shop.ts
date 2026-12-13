/** Online jewelry shop — shared types (mock catalog now, CMS/API later). */

export type ShopCategorySlug =
  | "rings"
  | "hoops"
  | "studs"
  | "labrets"
  | "barbells"
  | "clickers";

export type ShopCategory = {
  slug: ShopCategorySlug;
  label: string;
  tagline: string;
};

/** Procedural 3D model used by the viewer when no CMS `.glb` is provided. */
export type JewelryModelKind =
  | "ring"
  | "hoop"
  | "stud"
  | "labret"
  | "barbell"
  | "clicker";

export type MetalFinish = "titanium" | "gold" | "rose-gold" | "black";
export type GemColor = "clear" | "opal" | "emerald" | "ruby" | "sapphire" | "none";

export type ShopMetalOption = {
  id: MetalFinish;
  label: string;
  /** Extra cost on top of base price (CAD). */
  priceDelta: number;
};

export type ShopGemOption = {
  id: GemColor;
  label: string;
  priceDelta: number;
};

/** One purchasable combination (WooCommerce variation). `null` axis = any value. */
export type ShopVariant = {
  id: number;
  metal: MetalFinish | null;
  gem: GemColor | null;
  gauge: string | null;
  size: string | null;
  price: number;
  inStock: boolean;
};

export type ShopProduct = {
  slug: string;
  name: string;
  category: ShopCategorySlug;
  /** Short line under the name. */
  subtitle: string;
  description: string;
  /** Base price in CAD. */
  price: number;
  compareAtPrice?: number | null;
  material: string;
  /** e.g. "16G (1.2mm)". */
  gauges: string[];
  /** e.g. "8mm", "10mm". */
  sizes: string[];
  metals: ShopMetalOption[];
  gems: ShopGemOption[];
  placements: string[];
  badges?: string[];
  inStock: boolean;
  model: JewelryModelKind;
  /**
   * Images: `localFile` lives in `public/dev-cms/` (mock), `cmsUrl` comes from the API (live).
   * When empty, the UI renders the 3D model as the product visual.
   */
  images: { localFile: string; cmsUrl?: string | null; alt: string }[];
  /** Optional `.glb` from CMS for real scanned/modelled pieces. */
  modelUrl?: string | null;
  /** Exact per-combination prices/stock from the backend. Absent in mock data. */
  variants?: ShopVariant[];
  updatedAt: string;
};

export type CartLine = {
  /** slug + variant signature. */
  key: string;
  slug: string;
  name: string;
  model: JewelryModelKind;
  metal: MetalFinish;
  gem: GemColor;
  gauge: string;
  size: string;
  unitPrice: number;
  quantity: number;
};

/** Server quote returned by `/api/shop/quote` (prices recalculated by the backend). */
export type ShopQuoteLine = {
  key: string;
  slug: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  error: string | null;
};

export type ShopQuote = {
  ok: boolean;
  currency: string;
  lines: ShopQuoteLine[];
  subtotal: number;
  shipping: number;
  tax: number;
  total: number;
  pickupEnabled: boolean;
  payInStudioEnabled: boolean;
  acceptingOrders: boolean;
};

export type ShopOrderSummary = {
  id: number;
  number: string;
  status: string;
  paid: boolean;
  paymentMethod: "card" | "in-studio";
  delivery: "ship" | "pickup" | "";
  email: string;
  total: number;
  items: { name: string; quantity: number; total: number }[];
};

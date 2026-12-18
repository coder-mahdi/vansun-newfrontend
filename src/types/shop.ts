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

/** Procedural 3D model used by the viewer when the product has no supplied model. */
export type JewelryModelKind =
  | "ring"
  | "hoop"
  | "stud"
  | "labret"
  | "barbell"
  | "clicker";

export type MetalFinish = "titanium" | "gold" | "rose-gold" | "black";
export type GemColor = "clear" | "opal" | "emerald" | "ruby" | "sapphire" | "none";

/** Decorative top / front of a piece (labret & stud tops, barbell ends, ring charms). */
export type JewelryTop =
  | "none"
  | "ball"
  | "disc"
  | "gem"
  | "heart"
  | "star"
  | "moon"
  | "flower"
  | "cluster"
  | "marquise_fan"
  | "leaf_climber"
  | "spike";

/** Shape of rings / hoops / clickers. */
export type RingStyle = "plain" | "pave_front" | "charm_drop" | "segment" | "septum_v" | "horseshoe";

/** Per-product design of the procedural 3D model (from the WP product fields). */
export type ProductLook = {
  top: JewelryTop;
  metalColor: MetalFinish;
  gemColor: GemColor;
  /** Stones on the top / along the front (0–30). */
  gemCount: number;
  ringStyle: RingStyle;
  /** Barbells: curved (navel) bar instead of straight. */
  curved: boolean;
  /** Supplied model shown instead of the procedural shape (copied from the product's `modelUrl`). */
  modelUrl?: string | null;
};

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

/** The same piece in another colour. `null` metal/gem = any; `null` model = procedural 3D design. */
export type ShopColor = {
  metal: MetalFinish | null;
  gem: GemColor | null;
  modelUrl: string | null;
  /** Own code of this colour, generated from a product code ("VS-LB-001-GD"). Absent for named products. */
  code?: string | null;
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
  /** Supplied 3D model data (see `three/supplied-model.ts`), shown instead of the procedural one. */
  modelUrl?: string | null;
  /** Other colours with their own 3D model. */
  colors?: ShopColor[];
  /** Exact per-combination prices/stock from the backend. Absent in mock data. */
  variants?: ShopVariant[];
  /** Design of the 3D model. `null`/absent = generic model for `model` (category). */
  look?: ProductLook | null;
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
  /** Names as shown on the product page (absent on carts saved before this existed). */
  metalLabel?: string;
  gemLabel?: string;
  gauge: string;
  size: string;
  unitPrice: number;
  quantity: number;
  /** Design of the 3D thumbnail (display only, never sent to checkout). */
  look?: ProductLook | null;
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

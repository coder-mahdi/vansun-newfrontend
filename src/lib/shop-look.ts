/**
 * Product "look" (design of the procedural 3D model): API parsing + default finish helpers.
 * Shared by server (catalog loader) and client (cards, product page, cart).
 */
import type {
  GemColor,
  JewelryModelKind,
  JewelryTop,
  MetalFinish,
  ProductLook,
  RingStyle,
  ShopColor,
  ShopProduct,
} from "@/types/shop";

export const JEWELRY_TOPS: readonly JewelryTop[] = [
  "none",
  "ball",
  "disc",
  "gem",
  "heart",
  "star",
  "moon",
  "flower",
  "cluster",
  "marquise_fan",
  "leaf_climber",
  "spike",
];
export const RING_STYLES: readonly RingStyle[] = ["plain", "pave_front", "charm_drop", "segment", "septum_v", "horseshoe"];
const METALS: readonly MetalFinish[] = ["titanium", "gold", "rose-gold", "black"];
const GEMS: readonly GemColor[] = ["none", "clear", "opal", "emerald", "ruby", "sapphire"];

export function defaultTop(kind: JewelryModelKind): JewelryTop {
  if (kind === "labret" || kind === "stud") return "gem";
  if (kind === "barbell") return "ball";
  return "none";
}

const pick = <T extends string>(list: readonly T[], v: unknown, fallback: T): T =>
  typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : fallback;

/** Defensive parse: unknown values → defaults, missing/invalid object → null (old API responses). */
export function parseLook(v: unknown, kind: JewelryModelKind): ProductLook | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const count = typeof o.gemCount === "number" && Number.isFinite(o.gemCount) ? o.gemCount : 1;
  return {
    top: pick(JEWELRY_TOPS, o.top, defaultTop(kind)),
    metalColor: pick(METALS, o.metalColor, "titanium"),
    gemColor: pick(GEMS, o.gemColor, "clear"),
    gemCount: Math.max(0, Math.min(30, Math.round(count))),
    ringStyle: pick(RING_STYLES, o.ringStyle, "plain"),
    curved: o.curved === true,
  };
}

/** Pre-selected metal: the design's colour when it's purchasable, else the first option. */
export function defaultMetal(product: ShopProduct): MetalFinish {
  const want = product.look?.metalColor;
  if (want && product.metals.some((m) => m.id === want)) return want;
  return product.metals[0]?.id ?? want ?? "titanium";
}

/** Pre-selected stone: the design's stone when it's purchasable, else the first option. */
export function defaultGem(product: ShopProduct): GemColor {
  const want = product.look?.gemColor;
  if (want && product.gems.some((g) => g.id === want)) return want;
  return product.gems[0]?.id ?? "none";
}

/**
 * Stone shown in the 3D model. When the product has no stone choice (only "No stone"),
 * the stones belong to the design, so the design's stone colour is drawn.
 */
export function visualGem(look: ProductLook | null | undefined, gems: { id: GemColor }[], gem: GemColor): GemColor {
  if (!look || gem !== "none") return gem;
  return gems.some((g) => g.id !== "none") ? gem : look.gemColor;
}

/** The product's colour entry for a selection; the most specific one wins. */
export function colorFor(product: ShopProduct, metal: MetalFinish, gem: GemColor): ShopColor | null {
  const score = (c: ShopColor) => Number(c.metal !== null) + Number(c.gem !== null);
  const hits = (product.colors ?? []).filter(
    (c) => (c.metal === null || c.metal === metal) && (c.gem === null || c.gem === gem)
  );
  return hits.sort((a, b) => score(b) - score(a))[0] ?? null;
}

/** Name of the piece in the selected colour: its own code ("VS-LB-001-GD") when it has one. */
export function pieceName(product: ShopProduct, metal: MetalFinish, gem: GemColor): string {
  return colorFor(product, metal, gem)?.code || product.name;
}

/** The product's design in the selected colour (its own supplied model, when it has one). */
export function lookFor(product: ShopProduct, metal: MetalFinish, gem: GemColor): ProductLook | null {
  if (!product.look) return null;
  const color = colorFor(product, metal, gem);
  return { ...product.look, modelUrl: color ? color.modelUrl : product.modelUrl };
}

/** Geometry part of a look, for the 3D builders. */
export function lookDesign(look: ProductLook | null | undefined) {
  if (!look) return null;
  return { top: look.top, gemCount: look.gemCount, ringStyle: look.ringStyle, curved: look.curved, modelUrl: look.modelUrl };
}

/** Look stored on a cart line: stone colour resolved to what the shopper sees. */
export function cartLook(product: ShopProduct, metal: MetalFinish, gem: GemColor): ProductLook | null {
  const look = lookFor(product, metal, gem);
  return look && { ...look, gemColor: visualGem(product.look, product.gems, gem) };
}

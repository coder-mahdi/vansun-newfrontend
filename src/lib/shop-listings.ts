/**
 * Shop list entries. A product stays one product with one page, but when it has other colours
 * (WooCommerce → "Other colours") the list shows every colour as its own piece.
 */
import { shopProductHref, variantInStock, variantPrice } from "@/lib/shop-format";
import { colorFor, defaultGem, defaultMetal } from "@/lib/shop-look";
import type { GemColor, MetalFinish, ShopMetalOption, ShopProduct } from "@/types/shop";

export type ShopListing = {
  key: string;
  product: ShopProduct;
  metal: MetalFinish;
  gem: GemColor;
  /** Metals selectable on the card (colours with their own card are left out). */
  metals: ShopMetalOption[];
  /** One of several entries of the same product: the card names its colour and links to it. */
  isColor: boolean;
  price: number;
  inStock: boolean;
};

/** Colour as shown to the shopper, e.g. "Gold-tone titanium · Ruby". */
export function shopColorLabel(product: ShopProduct, metal: MetalFinish, gem: GemColor) {
  return [
    product.metals.find((m) => m.id === metal)?.label,
    product.gems.length > 1 ? product.gems.find((g) => g.id === gem)?.label : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Link to the product page with a colour pre-selected. */
export function shopColorHref(slug: string, metal: MetalFinish, gem: GemColor) {
  return `${shopProductHref(slug)}?${new URLSearchParams({ metal, stone: gem })}`;
}

/** The product as a single entry. */
export function shopListing(product: ShopProduct): ShopListing {
  const metal = defaultMetal(product);
  const gem = defaultGem(product);
  return {
    key: product.slug,
    product,
    metal,
    gem,
    metals: product.metals,
    isColor: false,
    price: product.price,
    inStock: product.inStock,
  };
}

export function shopListings(products: ShopProduct[]): ShopListing[] {
  return products.flatMap((product) => {
    const main = shopListing(product);
    const colors = product.colors ?? [];
    if (colors.length === 0) return [main];

    const entry = (metal: MetalFinish, gem: GemColor, metals: ShopMetalOption[]): ShopListing => ({
      key: `${product.slug}|${metal}|${gem}`,
      product,
      metal,
      gem,
      metals,
      isColor: true,
      price: variantPrice(product, metal, gem),
      inStock: variantInStock(product, metal, gem),
    });
    const only = (id: MetalFinish) => product.metals.filter((m) => m.id === id);

    const others = colors.map((c) => {
      const metal = c.metal ?? main.metal;
      return entry(metal, c.gem ?? main.gem, only(metal));
    });
    // a colour entry for the main piece's own colour replaces the main card
    if (colorFor(product, main.metal, main.gem)) return others;
    const rest = product.metals.filter((m) => !colors.some((c) => c.metal === m.id));
    return [entry(main.metal, main.gem, rest), ...others];
  });
}

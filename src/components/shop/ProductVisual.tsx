import Image from "next/image";
import { contentImageUrl } from "@/lib/content-assets";
import { cn } from "@/lib/helpers";
import { colorFor, defaultGem, defaultMetal, lookDesign, lookFor, visualGem } from "@/lib/shop-look";
import type { GemColor, MetalFinish, ShopProduct } from "@/types/shop";
import { JewelrySpinImage } from "./JewelrySpinImage";

type Props = {
  product: ShopProduct;
  metal?: MetalFinish;
  gem?: GemColor;
  className?: string;
  sizes?: string;
  spinOnHover?: boolean;
};

/**
 * CMS/local photo when the product has images; otherwise the baked 3D render.
 * Photos show the main piece, so its other colours always use their 3D model.
 */
export function ProductVisual({ product, className, sizes, spinOnHover, ...selected }: Props) {
  const metal = selected.metal ?? defaultMetal(product);
  const gem = selected.gem ?? defaultGem(product);
  const first = product.images[0];
  if (first && !colorFor(product, metal, gem)) {
    return (
      <div className={cn("product-visual product-visual--photo", className)}>
        <Image
          src={contentImageUrl(first.localFile, first.cmsUrl)}
          alt={first.alt}
          fill
          sizes={sizes ?? "(max-width: 768px) 50vw, 25vw"}
          className="product-visual__img"
        />
      </div>
    );
  }
  return (
    <JewelrySpinImage
      className={cn("product-visual", className)}
      kind={product.model}
      metal={metal}
      gem={visualGem(product.look, product.gems, gem)}
      design={lookDesign(lookFor(product, metal, gem))}
      alt={`${product.name} — 3D render`}
      spinOnHover={spinOnHover}
    />
  );
}

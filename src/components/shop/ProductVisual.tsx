import Image from "next/image";
import { contentImageUrl } from "@/lib/content-assets";
import { cn } from "@/lib/helpers";
import { defaultGem, defaultMetal, lookDesign, visualGem } from "@/lib/shop-look";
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
 */
export function ProductVisual({ product, metal, gem, className, sizes, spinOnHover }: Props) {
  const first = product.images[0];
  if (first) {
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
      metal={metal ?? defaultMetal(product)}
      gem={visualGem(product.look, product.gems, gem ?? defaultGem(product))}
      design={lookDesign(product.look)}
      alt={`${product.name} — 3D render`}
      spinOnHover={spinOnHover}
    />
  );
}

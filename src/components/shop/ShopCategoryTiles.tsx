import Link from "next/link";
import { SHOP_CATEGORIES } from "@/data/shop-catalog";
import { shopCategoryHref } from "@/lib/shop-format";
import type { GemColor, JewelryModelKind, MetalFinish, ShopCategorySlug } from "@/types/shop";
import { JewelrySpinImage } from "./JewelrySpinImage";
import { Reveal } from "./Reveal";

const LOOK: Record<ShopCategorySlug, { kind: JewelryModelKind; metal: MetalFinish; gem: GemColor }> = {
  rings: { kind: "ring", metal: "titanium", gem: "none" },
  hoops: { kind: "hoop", metal: "gold", gem: "none" },
  clickers: { kind: "clicker", metal: "rose-gold", gem: "clear" },
  studs: { kind: "stud", metal: "gold", gem: "emerald" },
  labrets: { kind: "labret", metal: "titanium", gem: "opal" },
  barbells: { kind: "barbell", metal: "black", gem: "none" },
};

export function ShopCategoryTiles({ counts }: { counts: Record<string, number> }) {
  return (
    <section className="shop-cats">
      <Reveal className="shop-section-head">
        <p className="shop-section-head__eyebrow">Shop by style</p>
        <h2 className="shop-section-head__title">Find your shape</h2>
      </Reveal>
      <ul className="shop-cats__list">
        {SHOP_CATEGORIES.map((c, i) => (
          <Reveal as="li" key={c.slug} index={i} variant="up">
            <Link href={shopCategoryHref(c.slug)} className="shop-cats__tile">
              <JewelrySpinImage {...LOOK[c.slug]} alt={c.label} className="shop-cats__img" />
              <span className="shop-cats__label">{c.label}</span>
              <span className="shop-cats__meta">
                {c.tagline} · {counts[c.slug] ?? 0}
              </span>
            </Link>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}

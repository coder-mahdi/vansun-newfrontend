import Image from "next/image";
import Link from "next/link";
import { Reveal } from "./Reveal";

const POINTS = [
  { title: "Implant grade", text: "ASTM F-136 titanium and solid gold only — safe for fresh and healed piercings." },
  { title: "Fitted by pros", text: "Bring your order to the studio and our piercers will change it for free." },
  { title: "Made to last", text: "Mirror polish, secure threadless ends and lifetime support on every piece." },
];

export function ShopStudioBanner() {
  return (
    <section className="shop-studio">
      <ul className="shop-studio__points">
        {POINTS.map((p, i) => (
          <Reveal as="li" key={p.title} index={i} className="shop-studio__point">
            <span className="shop-studio__num">0{i + 1}</span>
            <h3>{p.title}</h3>
            <p>{p.text}</p>
          </Reveal>
        ))}
      </ul>

      <Reveal className="shop-studio__banner" variant="fade">
        <div className="shop-studio__media">
          <Image src="/images/Shop/salon.webp" alt="Vansun Studio on Granville Street" fill sizes="(max-width: 900px) 100vw, 50vw" />
        </div>
        <div className="shop-studio__copy">
          <p className="shop-section-head__eyebrow">In studio</p>
          <h2>Try it on before you take it home</h2>
          <p>
            Every piece online is also in our Granville Street showroom. Book a quick fitting and we&apos;ll help you
            curate the perfect ear.
          </p>
          <Link href="/book/piercing" className="shop-btn shop-btn--primary">
            Book a fitting
          </Link>
        </div>
      </Reveal>
    </section>
  );
}

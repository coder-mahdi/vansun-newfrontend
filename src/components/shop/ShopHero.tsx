import Link from "next/link";
import { Fragment } from "react";
import { JewelryViewer3D } from "./JewelryViewer3D";

const HEADLINE = ["Jewelry", "made", "to", "be", "lived", "in."];

export function ShopHero() {
  return (
    <section className="shop-hero">
      <div className="shop-hero__bg" aria-hidden>
        <span className="shop-hero__orb shop-hero__orb--a" />
        <span className="shop-hero__orb shop-hero__orb--b" />
        <span className="shop-hero__grain" />
      </div>

      <div className="shop-hero__inner">
        <div className="shop-hero__copy">
          <p className="shop-hero__eyebrow">Vansun Studio · Online Jewelry</p>
          <h1 className="shop-hero__title">
            {HEADLINE.map((w, i) => (
              <Fragment key={i}>
                <span className="shop-hero__word" style={{ animationDelay: `${120 + i * 90}ms` }}>
                  {w}
                </span>
                {i === 3 ? <br /> : " "}
              </Fragment>
            ))}
          </h1>
          <p className="shop-hero__lead">
            Implant-grade titanium and solid 14k gold, chosen by our piercers. Explore every piece in 3D, order
            online, and we&apos;ll ship it to you or have it ready for pickup at our studio.
          </p>
          <div className="shop-hero__ctas">
            <Link href="#collection" className="shop-btn shop-btn--light">
              Shop the collection
            </Link>
            <Link href="/book/piercing" className="shop-btn shop-btn--outline-light">
              Book a piercing
            </Link>
          </div>
        </div>

        <div className="shop-hero__stage">
          <div className="shop-hero__halo" aria-hidden />
          <JewelryViewer3D kind="clicker" metal="gold" gem="clear" interactive={false} className="shop-hero__viewer" />
        </div>
      </div>

      <div className="shop-hero__marquee" aria-hidden>
        <div className="shop-hero__marquee-track">
          {Array.from({ length: 2 }).map((_, k) => (
            <span key={k}>
              ✦ ASTM F-136 Titanium ✦ Solid 14k Gold ✦ Nickel-free ✦ Shipped across Canada ✦ Free studio pickup ✦
              Threadless &amp; internally threaded&nbsp;
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

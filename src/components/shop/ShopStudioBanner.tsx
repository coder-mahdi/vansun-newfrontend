import Image from "next/image";
import Link from "next/link";
import { Reveal } from "./Reveal";

/** How buying online works — shown right under the hero. */
const STEPS = [
  { title: "Choose your piece", text: "Spin it in 3D, then pick the metal, stone, gauge and size that suit you." },
  { title: "Pay securely online", text: "Check out with your card in a few steps — no account needed." },
  { title: "Shipped or picked up", text: "We ship it to your door, or have it ready for free pickup at our Granville Street studio." },
];

export function ShopHowItWorks() {
  return (
    <section className="shop-studio shop-studio--steps" aria-labelledby="shop-how-title">
      <div className="shop-section-head">
        <p className="shop-section-head__eyebrow">Shop online</p>
        <h2 className="shop-section-head__title" id="shop-how-title">
          Body jewelry, delivered
        </h2>
        <p className="shop-section-head__lead">
          Everything here can be bought online. Want a new piercing instead? That&apos;s booked separately with our
          piercers.
        </p>
      </div>
      <ul className="shop-studio__points">
        {STEPS.map((p, i) => (
          <Reveal as="li" key={p.title} index={i} className="shop-studio__point">
            <span className="shop-studio__num">0{i + 1}</span>
            <h3>{p.title}</h3>
            <p>{p.text}</p>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}

export function ShopStudioBanner() {
  return (
    <section className="shop-studio">
      <Reveal className="shop-studio__banner" variant="fade">
        <div className="shop-studio__media">
          <Image src="/images/Shop/salon.webp" alt="Vansun Studio on Granville Street" fill sizes="(max-width: 900px) 100vw, 50vw" />
        </div>
        <div className="shop-studio__copy">
          <p className="shop-section-head__eyebrow">Piercing</p>
          <h2>Looking for a new piercing?</h2>
          <p>
            Online orders are jewelry only. For a piercing, book an appointment at our Granville Street studio —
            you&apos;ll choose your jewelry as part of the booking.
          </p>
          <div className="shop-studio__ctas">
            <Link href="/book/piercing" className="shop-btn shop-btn--primary">
              Book piercing
            </Link>
            <Link href="/piercing/price-list" className="shop-btn shop-btn--outline-light">
              Piercing price list
            </Link>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

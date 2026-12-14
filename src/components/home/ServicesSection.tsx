import Image from "next/image";
import Link from "next/link";

import { homeServices, homeShopService, type HomeService } from "@/data/home-services";
import { cn } from "@/lib/helpers";

export function ServicesSection({
  className,
  serviceImages,
  shopImage,
}: {
  className?: string;
  serviceImages: {
    tattoo: { url: string; alt: string };
    piercing: { url: string; alt: string };
  };
  /** Set while the online shop is public → adds the "Jewelry Shop" panel. */
  shopImage?: { url: string; alt: string } | null;
}) {
  const items: HomeService[] = homeServices.map((item) => {
    const cms = serviceImages[item.kind === "tattoo" ? "tattoo" : "piercing"];
    return {
      ...item,
      // the jewelry gallery moves to the shop panel when that panel is shown
      galleryLinks: shopImage
        ? item.galleryLinks?.filter((g) => g.href !== "/gallery/jewelry")
        : item.galleryLinks,
      imageUrl: cms.url,
      imageAlt: cms.alt,
    };
  });
  if (shopImage) {
    items.push({ ...homeShopService, imageUrl: shopImage.url, imageAlt: shopImage.alt });
  }

  return (
    <section
      id="services"
      className={cn("services", className)}
      aria-labelledby="services-heading"
    >
      <h2 id="services-heading">Services</h2>
      <div className={cn("services-items-container", items.length === 3 && "services-items-container--three")}>
        {items.map((item) => (
          <article key={item.bookHref} className="services-item">
            <h3>{item.title}</h3>
            <Image
              className="services-image"
              src={item.imageUrl}
              alt={item.imageAlt}
              width={150}
              height={150}
              sizes="(max-width: 480px) 110px, (max-width: 768px) 125px, (max-width: 1023px) 135px, 150px"
            />
            <p>{item.description}</p>
            <div className="button-group">
              <Link className="btn-book" href={item.bookHref}>
                {item.bookLabel}
              </Link>
              {item.galleryLinks?.map((g) => (
                <Link key={g.href} className="btn-gallery" href={g.href}>
                  {g.label}
                </Link>
              ))}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

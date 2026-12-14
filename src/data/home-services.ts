import { devCmsAsset } from "@/lib/content-assets";

export type HomeServiceGalleryLink = {
  label: string;
  href: string;
};

export type HomeService = {
  /** Which image slot / panel this is. */
  kind: "tattoo" | "piercing" | "shop";
  title: string;
  description: string;
  /** File in `public/dev-cms/` (mock); swap to CMS URL when live. */
  imageUrl: string;
  imageAlt: string;
  bookLabel: string;
  bookHref: string;
  /** Secondary CTAs (e.g. gallery pages). */
  galleryLinks?: HomeServiceGalleryLink[];
};

export const homeServices: HomeService[] = [
  {
    kind: "tattoo",
    title: "Tattoo",
    description:
      "Custom tattoo work tailored to your story. Browse the gallery and book a consultation.",
    imageUrl: devCmsAsset("service-tattoo.jpg"),
    imageAlt: "Tattoo work at Vansun Studio",
    bookLabel: "Book tattoo",
    bookHref: "/book/tattoo",
    galleryLinks: [{ label: "Tattoo gallery", href: "/gallery/tattoo" }],
  },
  {
    kind: "piercing",
    title: "Piercing",
    description:
      "Safe, precise piercing with jewelry options to match your style.",
    imageUrl: devCmsAsset("service-piercing.jpg"),
    imageAlt: "Piercing at Vansun Studio",
    bookLabel: "Book piercing",
    bookHref: "/book/piercing",
    galleryLinks: [
      { label: "Piercing gallery", href: "/gallery/piercing" },
      { label: "Jewelry gallery", href: "/gallery/jewelry" },
      { label: "Piercing price list", href: "/piercing/price-list" },
    ],
  },
];

/** Third panel, shown while the online shop is public. Image = first jewelry gallery photo (CMS). */
export const homeShopService: Omit<HomeService, "imageUrl" | "imageAlt"> = {
  kind: "shop",
  title: "Jewelry Shop",
  description:
    "Implant-grade titanium and 14k gold body jewelry, shown in 3D. Order online for delivery or free pickup at the studio.",
  bookLabel: "Shop jewelry",
  bookHref: "/shop",
  galleryLinks: [{ label: "Jewelry gallery", href: "/gallery/jewelry" }],
};

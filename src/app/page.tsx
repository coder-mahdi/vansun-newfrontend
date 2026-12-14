import { AboutUsSection } from "@/components/home/AboutUsSection";
import { FeaturedBlogsSection } from "@/components/home/FeaturedBlogsSection";
import { HeroSection } from "@/components/home/HeroSection";
import { HomePiercingShowcase } from "@/components/home/HomePiercingShowcase";
import { JewelryGallerySection } from "@/components/home/JewelryGallerySection";
import { ServicesSection } from "@/components/home/ServicesSection";
import {
  fetchBlogSummaries,
  fetchBlogVideos,
  pickLatestBlogVideo,
} from "@/lib/blog-api";
import { loadHomePageContent } from "@/lib/home-cms";
import { isShopPublic } from "@/lib/shop-visibility";

/** Always run CMS fetch at request time (avoids stale static HTML vs curl). */
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [blogPosts, home, videos, showShop] = await Promise.all([
    fetchBlogSummaries(),
    loadHomePageContent(),
    fetchBlogVideos(),
    isShopPublic(),
  ]);
  const shopPhoto = home.jewelry.slides[0];
  const latestVideo = pickLatestBlogVideo(videos);

  return (
    <>
      <HeroSection hero={home.hero} />
      <ServicesSection
        serviceImages={home.serviceImages}
        shopImage={
          showShop && shopPhoto
            ? { url: shopPhoto.source_url, alt: shopPhoto.alt || "Body jewelry from the Vansun online shop" }
            : null
        }
      />
      <JewelryGallerySection
        title={home.jewelry.title}
        intro={home.jewelry.intro}
        slides={home.jewelry.slides}
      />
      <HomePiercingShowcase />
      <AboutUsSection
        title={home.about.title}
        body={home.about.body}
        imageUrl={home.about.imageUrl}
        imageAlt={home.about.title}
      />
      <FeaturedBlogsSection posts={blogPosts} latestVideo={latestVideo} />
    </>
  );
}

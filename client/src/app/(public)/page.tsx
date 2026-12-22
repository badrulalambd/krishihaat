import { Suspense } from "react";
import { CropCategories } from "@/components/home/crop-categories";
import { FeaturedHarvestsFallback, FeaturedHarvestsSection } from "@/components/home/featured-harvests-section";
import { FinalCtaSection } from "@/components/home/final-cta-section";
import { HeroSection } from "@/components/home/hero-section";
import { HowItWorksSection } from "@/components/home/how-it-works";
import { MarketplaceHighlights } from "@/components/home/marketplace-highlights";
import { TrustSection } from "@/components/home/trust-section";

export default function HomePage() {
  return (
    <>
      <HeroSection />
      <MarketplaceHighlights />
      <CropCategories />
      <Suspense fallback={<FeaturedHarvestsFallback />}>
        <FeaturedHarvestsSection />
      </Suspense>
      <HowItWorksSection />
      <TrustSection />
      <FinalCtaSection />
    </>
  );
}

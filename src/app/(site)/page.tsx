import HeroSection from "@/components/ananta/HeroSection";
import FeaturedArticles from "@/components/ananta/FeaturedArticles";
import AreasSection from "@/components/ananta/AreasSection";
import CommunitySection from "@/components/ananta/CommunitySection";
import { approvedStories, latestCards } from "@/lib/cards";

export default async function Home() {
  const [articles, stories] = await Promise.all([latestCards(6), approvedStories(3)]);
  return (
    <>
      <HeroSection />
      <FeaturedArticles articles={articles} />
      <AreasSection />
      <CommunitySection stories={stories} />
    </>
  );
}

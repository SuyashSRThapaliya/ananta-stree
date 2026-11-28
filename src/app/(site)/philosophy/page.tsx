import type { Metadata } from "next";
import { Suspense } from "react";
import CategoryView from "@/components/ananta/CategoryView";
import PhilosophyIntro from "@/components/ananta/PhilosophyContent";
import { categoryData } from "@/lib/category-data";

export const metadata: Metadata = {
  title: "Philosophy",
  description: "Womanhood & Society, Mind & Body, and Science & Belief: philosophical perspectives on women's lives and health.",
  alternates: { canonical: "/philosophy" },
};

export default async function Page() {
  const { cards, filters, info } = await categoryData("philosophy");
  return (
    <Suspense fallback={null}>
      <CategoryView title={info!.title} description={info!.description} articles={cards} filters={filters} hero={<PhilosophyIntro />} />
    </Suspense>
  );
}

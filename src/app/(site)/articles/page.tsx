import type { Metadata } from "next";
import { Suspense } from "react";
import CategoryView from "@/components/ananta/CategoryView";
import { categoryData } from "@/lib/category-data";

export const metadata: Metadata = { title: "All Articles", alternates: { canonical: "/articles" } };

export default async function AllArticles() {
  const { cards, filters } = await categoryData(null);
  return (
    <Suspense fallback={null}>
      <CategoryView title="All Articles" description="Explore all our wellness articles and insights." articles={cards} filters={filters} />
    </Suspense>
  );
}

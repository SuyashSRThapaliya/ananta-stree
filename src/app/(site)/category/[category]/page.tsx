import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import CategoryView from "@/components/ananta/CategoryView";
import { categoryData } from "@/lib/category-data";
import { CATEGORY_MAP, isCategory } from "@/lib/categories";

type P = { params: Promise<{ category: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const c = (await params).category.toLowerCase();
  if (!isCategory(c)) return {};
  return { title: CATEGORY_MAP[c].title, description: CATEGORY_MAP[c].description, alternates: { canonical: `/category/${c}` } };
}

export default async function CategoryPage({ params }: P) {
  const c = (await params).category.toLowerCase();
  if (!isCategory(c)) notFound();
  const { cards, filters, info } = await categoryData(c);
  return (
    <Suspense fallback={null}>
      <CategoryView title={info!.title} description={info!.description} articles={cards} filters={filters} />
    </Suspense>
  );
}

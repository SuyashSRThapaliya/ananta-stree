import type { MetadataRoute } from "next";
import { listPublic } from "@/lib/articles";
import { CATEGORIES } from "@/lib/categories";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const { items } = await listPublic({ pageSize: 5000 });
  return [
    { url: `${site}/`, changeFrequency: "weekly", priority: 1 },
    ...["/articles", "/about", "/philosophy", "/community", "/privacy", "/terms"].map((p) => ({ url: `${site}${p}` })),
    ...CATEGORIES.filter((c) => c.slug !== "philosophy").map((c) => ({ url: `${site}/category/${c.slug}` })),
    ...items.map((e) => ({ url: `${site}/article/${e.slug}`, lastModified: e.publicUpdatedAt ?? e.publishedAt })),
  ];
}

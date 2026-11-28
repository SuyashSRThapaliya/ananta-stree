import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "./db";
import { topics } from "./db/schema";
import { listPublic } from "./articles";
import { toCards } from "./cards";
import { CATEGORY_MAP, type CategoryKey } from "./categories";

/** Articles for a section plus its filter buttons: the section's sub-topics first, then any other tags in use. */
export async function categoryData(category: CategoryKey | null) {
  const { items } = await listPublic({ category: category ?? undefined, pageSize: 500 });
  const cards = await toCards(items);
  const defined = category
    ? await db.select({ slug: topics.slug, label: topics.name }).from(topics).where(eq(topics.category, category)).orderBy(asc(topics.position), asc(topics.name))
    : [];
  const seen = new Set(defined.map((d) => d.slug));
  const extra = new Map<string, string>();
  for (const c of cards) for (const t of c.topics) if (!seen.has(t.slug)) extra.set(t.slug, t.name);
  const filters = [...defined, ...[...extra].sort((a, b) => a[1].localeCompare(b[1])).map(([slug, label]) => ({ slug, label }))];
  const info = category ? CATEGORY_MAP[category] : null;
  return { cards, filters, info };
}

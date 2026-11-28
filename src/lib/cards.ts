import "server-only";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "./db";
import { articles, media, stories } from "./db/schema";
import { isPublic, publicColumns, topicsForArticles, type PublicSummary } from "./articles";
import { getSettings } from "./settings";
import type { CardArticle, CardStory } from "@/components/ananta/types";

const words = sql<number>`coalesce(array_length(regexp_split_to_array(trim(${articles.publishedText}), '\\s+'), 1), 0)`;

/** Turn public article rows into plain objects for the (client) card components. */
export async function toCards(rows: PublicSummary[]): Promise<CardArticle[]> {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const [s, tmap, wc, imgs] = await Promise.all([
    getSettings(),
    topicsForArticles(ids),
    db.select({ id: articles.id, n: words }).from(articles).where(inArray(articles.id, ids)),
    db.select().from(media).where(inArray(media.id, rows.map((r) => r.featuredMediaId).filter((x): x is string => !!x).concat(["00000000-0000-0000-0000-000000000000"]))),
  ]);
  const wmap = new Map(wc.map((w) => [w.id, Number(w.n)]));
  const imap = new Map(imgs.map((m) => [m.id, m]));
  return rows.map((r) => {
    const m = r.featuredMediaId ? imap.get(r.featuredMediaId) : undefined;
    return {
      id: r.id, slug: r.slug, title: r.title, excerpt: r.description ?? "", category: r.category ?? "",
      author: r.authorName || s.authorName, readTime: Math.max(1, Math.round((wmap.get(r.id) ?? 0) / 220)),
      publishedAt: r.publishedAt.toISOString(), topics: tmap.get(r.id) ?? [],
      image: m ? { id: m.id, width: m.width, height: m.height, variants: m.variants } : null,
    };
  });
}

export async function latestCards(limit: number, opts: { category?: string; excludeId?: string } = {}) {
  const conds = [isPublic];
  if (opts.category) conds.push(eq(articles.publishedCategory, opts.category));
  if (opts.excludeId) conds.push(sql`${articles.id} <> ${opts.excludeId}`);
  const rows = await db.select(publicColumns).from(articles).where(and(...conds)).orderBy(desc(articles.publishedAt)).limit(limit);
  return toCards(rows as unknown as PublicSummary[]);
}

export async function approvedStories(limit = 100): Promise<CardStory[]> {
  const rows = await db.select().from(stories).where(eq(stories.status, "approved"))
    .orderBy(desc(stories.approvedAt)).limit(limit);
  return rows.map((r) => ({ id: r.id, title: r.title, content: r.content, authorName: r.authorName, date: (r.approvedAt ?? r.submittedAt).toISOString() }));
}

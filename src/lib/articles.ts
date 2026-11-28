import "server-only";
import { and, asc, count, desc, eq, ilike, inArray, lte, ne, or, sql } from "drizzle-orm";
import { db } from "./db";
import { articles, articleTopics, corrections, media, topics } from "./db/schema";
import { getMediaMap } from "./media";
import { collectMediaIds } from "./content/walk";
import type { Doc } from "./content/types";
import type { MediaInfo } from "@/components/article/Render";

/** The only condition under which an post may appear anywhere public. */
export const isPublic = and(eq(articles.status, "published"), lte(articles.publishedAt, sql`now()`));

export const publicColumns = {
  id: articles.id,
  slug: articles.publishedSlug,
  title: articles.publishedTitle,
  description: articles.publishedDescription,
  publishedAt: articles.publishedAt,
  publicUpdatedAt: articles.publicUpdatedAt,
  featuredMediaId: articles.publishedFeaturedMediaId,
  kind: articles.publishedKind,
  category: articles.publishedCategory,
  authorName: articles.publishedAuthorName,
  readText: articles.publishedText,
};

export type PublicSummary = {
  id: string; slug: string; title: string; description: string; publishedAt: Date;
  publicUpdatedAt: Date | null; featuredMediaId: string | null; kind: string | null;
  category: string | null; authorName: string | null; readText?: string | null;
};

const asSummary = (r: Record<string, unknown>) => r as unknown as PublicSummary;

export async function listPublic(opts: { q?: string; topicSlug?: string; category?: string; page?: number; pageSize?: number } = {}) {
  const pageSize = opts.pageSize ?? 10;
  const page = Math.max(1, opts.page ?? 1);
  const conds = [isPublic];
  const q = opts.q?.trim().slice(0, 200);
  if (q) {
    conds.push(or(
      sql`${articles.searchVector} @@ websearch_to_tsquery('english', ${q})`,
      ilike(articles.publishedTitle, `%${q.replace(/[%_\\]/g, "")}%`),
      ilike(articles.publishedCategory, q.replace(/[%_\\]/g, "")),
      sql`${articles.id} in (select ${articleTopics.articleId} from ${articleTopics} join ${topics} on ${topics.id} = ${articleTopics.topicId} where ${topics.name} ilike ${"%" + q.replace(/[%_\\]/g, "") + "%"})`,
    )!);
  }
  if (opts.category) conds.push(eq(articles.publishedCategory, opts.category));
  if (opts.topicSlug) {
    conds.push(sql`${articles.id} in (select ${articleTopics.articleId} from ${articleTopics} join ${topics} on ${topics.id} = ${articleTopics.topicId} where ${topics.slug} = ${opts.topicSlug})`);
  }
  const where = and(...conds);
  const order = q
    ? [desc(sql`ts_rank(${articles.searchVector}, websearch_to_tsquery('english', ${q}))`), desc(articles.publishedAt)]
    : [desc(articles.publishedAt)];
  const [rows, [{ total }]] = await Promise.all([
    db.select(publicColumns).from(articles).where(where).orderBy(...order).limit(pageSize).offset((page - 1) * pageSize),
    db.select({ total: count() }).from(articles).where(where),
  ]);
  return { items: rows.map(asSummary), total: Number(total), page, pageSize, pages: Math.max(1, Math.ceil(Number(total) / pageSize)) };
}

export async function getPublicArticle(slug: string) {
  const [row] = await db.select().from(articles).where(and(isPublic, eq(articles.publishedSlug, slug))).limit(1);
  return row ?? null;
}

/** Old slugs keep working: return the current slug for a redirected one. */
export async function resolveRedirect(slug: string) {
  const res = await db.execute<{ slug: string }>(sql`
    select a.published_slug as slug from slug_redirects r join articles a on a.id = r.article_id
    where r.from_slug = ${slug} and a.status = 'published' and a.published_at <= now() limit 1`);
  return res.rows[0]?.slug ?? null;
}

export async function topicsForArticles(ids: string[]) {
  if (!ids.length) return new Map<string, { slug: string; name: string }[]>();
  const rows = await db.select({ articleId: articleTopics.articleId, slug: topics.slug, name: topics.name })
    .from(articleTopics).innerJoin(topics, eq(topics.id, articleTopics.topicId))
    .where(inArray(articleTopics.articleId, ids)).orderBy(asc(topics.name));
  const map = new Map<string, { slug: string; name: string }[]>();
  for (const r of rows) map.set(r.articleId, [...(map.get(r.articleId) ?? []), { slug: r.slug, name: r.name }]);
  return map;
}

/** Topics that contain at least one public post. */
export async function activeTopics() {
  const rows = await db.select({ id: topics.id, slug: topics.slug, name: topics.name, description: topics.description, n: count(articles.id) })
    .from(topics)
    .innerJoin(articleTopics, eq(articleTopics.topicId, topics.id))
    .innerJoin(articles, and(eq(articles.id, articleTopics.articleId), isPublic))
    .groupBy(topics.id).orderBy(asc(topics.name));
  return rows.map((r) => ({ ...r, n: Number(r.n) }));
}

export async function getTopicBySlug(slug: string) {
  const [t] = await db.select().from(topics).where(eq(topics.slug, slug)).limit(1);
  return t ?? null;
}

export async function getPublicSummary(id: string | null | undefined) {
  if (!id) return null;
  const [r] = await db.select(publicColumns).from(articles).where(and(isPublic, eq(articles.id, id))).limit(1);
  return r ? asSummary(r) : null;
}

export async function recentPublic(limit: number, excludeId?: string | null) {
  const rows = await db.select(publicColumns).from(articles)
    .where(excludeId ? and(isPublic, ne(articles.id, excludeId)) : isPublic)
    .orderBy(desc(articles.publishedAt)).limit(limit);
  return rows.map(asSummary);
}

export async function publicCorrections(articleId: string) {
  return db.select().from(corrections).where(eq(corrections.articleId, articleId)).orderBy(asc(corrections.createdAt));
}

/** Media lookup for rendering. `requirePublic` hides anything not yet cleared for public view. */
export async function mediaForDoc(doc: Doc | null, extra: (string | null | undefined)[] = []) {
  const ids = [...(doc ? collectMediaIds(doc) : []), ...extra.filter((x): x is string => !!x)];
  const map = await getMediaMap(ids);
  const out = new Map<string, MediaInfo>();
  for (const [id, m] of map) out.set(id, { id, width: m.width, height: m.height, variants: m.variants });
  return out;
}

export async function mediaInfo(id: string | null | undefined): Promise<MediaInfo | null> {
  if (!id) return null;
  const [m] = await db.select().from(media).where(eq(media.id, id)).limit(1);
  return m ? { id: m.id, width: m.width, height: m.height, variants: m.variants } : null;
}

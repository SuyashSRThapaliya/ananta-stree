import { notFound } from "next/navigation";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { articles, articleTopics, corrections, newsletterIssues, revisions, topics } from "@/lib/db/schema";
import { getSettings } from "@/lib/settings";
import { timeZoneLabel } from "@/lib/time";
import { EditorApp } from "@/editor/EditorApp";
import type { JSONContent } from "@tiptap/core";

export const metadata = { title: "Edit post" };

export default async function EditPost({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [a] = await db.select().from(articles).where(eq(articles.id, id));
  if (!a) notFound();
  const [s, allTopics, selected, revs, corr, issue, published] = await Promise.all([
    getSettings(),
    db.select({ id: topics.id, name: topics.name, slug: topics.slug, category: topics.category }).from(topics).orderBy(asc(topics.position), asc(topics.name)),
    db.select({ id: articleTopics.topicId }).from(articleTopics).where(eq(articleTopics.articleId, id)),
    db.select({ id: revisions.id, reason: revisions.reason, createdAt: revisions.createdAt, title: revisions.title }).from(revisions)
      .where(eq(revisions.articleId, id)).orderBy(desc(revisions.createdAt)).limit(40),
    db.select().from(corrections).where(eq(corrections.articleId, id)).orderBy(asc(corrections.createdAt)),
    db.select({ id: newsletterIssues.id, status: newsletterIssues.status }).from(newsletterIssues).where(eq(newsletterIssues.articleId, id)),
    db.select({ id: articles.id, title: articles.publishedTitle }).from(articles)
      .where(and(eq(articles.status, "published"), sql`${articles.publishedAt} <= now()`)).orderBy(desc(articles.publishedAt)),
  ]);
  return (
    <EditorApp
      article={{
        id: a.id, title: a.title, description: a.description, slug: a.slug, content: a.content as JSONContent, kind: a.kind, layout: a.layout, category: a.category, authorName: a.authorName,
        featuredMediaId: a.featuredMediaId, relatedArticleId: a.relatedArticleId, version: a.version, updatedAt: a.updatedAt.toISOString(),
        status: a.status, publishedAt: a.publishedAt?.toISOString() ?? null, publishedSlug: a.publishedSlug, publicUpdatedAt: a.publicUpdatedAt?.toISOString() ?? null,
        notifyOnPublish: a.notifyOnPublish,
      }}
      articleId={a.id}
      topics={allTopics}
      selectedTopicIds={selected.map((x) => x.id)}
      publishedPosts={published.map((p) => ({ id: p.id, title: p.title ?? "" }))}
      revisions={revs.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }))}
      corrections={corr.map((c) => ({ id: c.id, body: c.body, createdAt: c.createdAt.toISOString() }))}
      issue={issue[0] ?? null}
      featured={s.featuredArticleId === a.id}
      defaultAuthor={s.authorName}
      timezone={s.timezone}
      timezoneLabel={timeZoneLabel(s.timezone)}
      siteUrl={process.env.SITE_URL ?? "http://localhost:3000"}
    />
  );
}

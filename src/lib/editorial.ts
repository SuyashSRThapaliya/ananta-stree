import { and, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { db } from "./db";
import {
  articles, articleTopics, corrections, editorialNotes, newsletterIssues, publicationJobs, revisions, slugRedirects, sources,
} from "./db/schema";
import { collectCites, collectNotes, plainText, stripPrivate } from "./content/walk";
import { EMPTY_DOC, ARTICLE_KINDS, type Doc } from "./content/types";
import { isValidSlug, slugify } from "./slug";
import { refreshMediaVisibility } from "./media";
import { clearFeaturedIf } from "./settings";
import { log } from "./log";
import { isCategory } from "./categories";

export class EditorialError extends Error {}

const REVISION_INTERVAL_MS = 10 * 60 * 1000;

function validateDoc(content: unknown): Doc {
  if (!content || typeof content !== "object" || (content as Doc).type !== "doc") throw new EditorialError("Invalid document.");
  if (JSON.stringify(content).length > 3_000_000) throw new EditorialError("This post is too large to save.");
  return content as Doc;
}

async function uniqueSlug(base: string, excludeId?: string) {
  const root = slugify(base) || "untitled";
  for (let i = 0; i < 200; i++) {
    const candidate = i === 0 ? root : `${root}-${i + 1}`;
    if (await slugAvailable(candidate, excludeId)) return candidate;
  }
  return `${root}-${Date.now()}`;
}

export async function slugAvailable(slug: string, articleId?: string) {
  const res = await db.execute<{ n: number }>(sql`
    select (select count(*) from articles where (slug = ${slug} or published_slug = ${slug}) ${articleId ? sql`and id <> ${articleId}` : sql``})
         + (select count(*) from slug_redirects where from_slug = ${slug} ${articleId ? sql`and article_id <> ${articleId}` : sql``}) as n`);
  return Number(res.rows[0].n) === 0;
}

export async function createDraft() {
  const slug = await uniqueSlug(`untitled-${Math.random().toString(36).slice(2, 7)}`);
  const [row] = await db.insert(articles).values({ slug, content: EMPTY_DOC }).returning({ id: articles.id });
  return row.id;
}

export type DraftPatch = {
  title?: string; description?: string; content?: unknown; slug?: string; kind?: string; layout?: string;
  category?: string; authorName?: string;
  featuredMediaId?: string | null; relatedArticleId?: string | null; topicIds?: string[];
};

/** Autosave and explicit saves. Uses optimistic concurrency via `version`. */
export async function saveDraft(id: string, patch: DraftPatch, version: number, reason: "autosave" | "manual" = "autosave") {
  return db.transaction(async (tx) => {
    const [cur] = await tx.select().from(articles).where(eq(articles.id, id)).for("update");
    if (!cur) throw new EditorialError("Post not found.");
    if (version !== cur.version) {
      return { ok: false as const, conflict: true, version: cur.version };
    }
    const set: Partial<typeof articles.$inferInsert> = { updatedAt: new Date(), version: cur.version + 1 };
    if (patch.title !== undefined) set.title = String(patch.title).slice(0, 300);
    if (patch.description !== undefined) set.description = String(patch.description).slice(0, 500);
    if (patch.kind !== undefined && patch.kind in ARTICLE_KINDS) set.kind = patch.kind;
    if (patch.layout !== undefined && ["standard", "literary"].includes(patch.layout)) set.layout = patch.layout;
    if (patch.category !== undefined && isCategory(patch.category)) set.category = patch.category;
    if (patch.authorName !== undefined) set.authorName = String(patch.authorName).trim().slice(0, 120);
    if (patch.featuredMediaId !== undefined) set.featuredMediaId = patch.featuredMediaId || null;
    if (patch.relatedArticleId !== undefined) set.relatedArticleId = patch.relatedArticleId && patch.relatedArticleId !== id ? patch.relatedArticleId : null;
    if (patch.slug !== undefined) {
      const slug = patch.slug.trim();
      if (!isValidSlug(slug)) throw new EditorialError("Use lowercase letters, numbers and hyphens in the URL.");
      if (!(await slugAvailable(slug, id))) throw new EditorialError("Another post already uses that URL.");
      set.slug = slug;
    }
    let doc: Doc | null = null;
    if (patch.content !== undefined) { doc = validateDoc(patch.content); set.content = doc; }

    await tx.update(articles).set(set).where(eq(articles.id, id));

    if (patch.topicIds) {
      await tx.delete(articleTopics).where(eq(articleTopics.articleId, id));
      const ids = [...new Set(patch.topicIds)].filter((t) => /^[0-9a-f-]{36}$/.test(t));
      if (ids.length) await tx.insert(articleTopics).values(ids.map((topicId) => ({ articleId: id, topicId })));
    }

    if (doc) {
      // Keep sources and private notes queryable in their own tables.
      await tx.delete(sources).where(eq(sources.articleId, id));
      const cites = collectCites(doc);
      const seen = new Set<string>();
      const rows = cites.filter((c) => (seen.has(c.citeId) ? false : (seen.add(c.citeId), true)));
      if (rows.length) await tx.insert(sources).values(rows.map((c, i) => ({ articleId: id, ...c, position: i })));
      await tx.delete(editorialNotes).where(eq(editorialNotes.articleId, id));
      const notes = collectNotes(doc);
      if (notes.length) await tx.insert(editorialNotes).values(notes.map((nn) => ({ articleId: id, ...nn })));

      const [last] = await tx.select({ createdAt: revisions.createdAt }).from(revisions)
        .where(eq(revisions.articleId, id)).orderBy(desc(revisions.createdAt)).limit(1);
      if (reason === "manual" || !last || Date.now() - last.createdAt.getTime() > REVISION_INTERVAL_MS) {
        await tx.insert(revisions).values({
          articleId: id, title: set.title ?? cur.title, description: set.description ?? cur.description, content: doc, reason,
        });
      }
    }
    return { ok: true as const, version: cur.version + 1, updatedAt: set.updatedAt! };
  });
}

export type PublishOptions = { at?: Date | null; notify?: boolean };

/**
 * Publish (or update) an post: copy the working draft into the public snapshot.
 * Private notes are stripped here, so nothing private can reach public routes.
 */
export async function publishArticle(id: string, opts: PublishOptions = {}) {
  const result = await db.transaction(async (tx) => {
    const [a] = await tx.select().from(articles).where(eq(articles.id, id)).for("update");
    if (!a) throw new EditorialError("Post not found.");
    if (!a.title.trim()) throw new EditorialError("Add a title before publishing.");
    // First publication: replace the placeholder URL ("untitled-abc12") with one made from the title.
    if (!a.publishedSlug && /^untitled-[a-z0-9]{5}$/.test(a.slug)) {
      a.slug = await uniqueSlug(a.title, id);
      await tx.update(articles).set({ slug: a.slug }).where(eq(articles.id, id));
    }
    if (!isValidSlug(a.slug)) throw new EditorialError("The URL is not valid.");
    if (!(await slugAvailable(a.slug, id))) throw new EditorialError("Another post already uses that URL.");

    const wasLive = a.status === "published" && a.publishedAt && a.publishedAt <= new Date();
    let publishedAt: Date;
    if (opts.at !== undefined && opts.at !== null) publishedAt = opts.at;
    else if (wasLive && a.publishedAt) publishedAt = a.publishedAt; // updating keeps the original date
    else publishedAt = new Date();
    if (wasLive && opts.at && opts.at.getTime() !== a.publishedAt!.getTime()) {
      throw new EditorialError("This post is already public. Unpublish it first if you want to schedule it again.");
    }

    const publicDoc = stripPrivate(a.content as Doc);
    const text = plainText(publicDoc);

    // Preserve old links when the public slug changes.
    if (a.publishedSlug && a.publishedSlug !== a.slug) {
      await tx.insert(slugRedirects).values({ fromSlug: a.publishedSlug, articleId: id })
        .onConflictDoUpdate({ target: slugRedirects.fromSlug, set: { articleId: id } });
    }
    await tx.delete(slugRedirects).where(and(eq(slugRedirects.fromSlug, a.slug), eq(slugRedirects.articleId, id)));

    const scheduled = publishedAt.getTime() > Date.now() + 5_000;
    await tx.update(articles).set({
      status: "published",
      publishedAt,
      notifyOnPublish: scheduled ? !!opts.notify : false,
      publishedSlug: a.slug,
      publishedTitle: a.title.trim(),
      publishedDescription: a.description.trim(),
      publishedContent: publicDoc,
      publishedText: text,
      publishedFeaturedMediaId: a.featuredMediaId,
      publishedRelatedArticleId: a.relatedArticleId,
      publishedKind: a.kind,
      publishedCategory: a.category,
      publishedAuthorName: a.authorName,
      publishedLayout: a.layout,
      publicUpdatedAt: wasLive ? new Date() : publishedAt,
    }).where(eq(articles.id, id));
    await tx.execute(sql`update articles set search_vector =
        setweight(to_tsvector('english', coalesce(published_title, '')), 'A') ||
        setweight(to_tsvector('english', coalesce(published_description, '')), 'B') ||
        setweight(to_tsvector('english', coalesce(published_text, '')), 'C')
      where id = ${id}`);

    await tx.insert(revisions).values({ articleId: id, title: a.title, description: a.description, content: a.content, reason: wasLive ? "update" : "publish" });

    // Scheduling: one live job per article.
    await tx.update(publicationJobs).set({ status: "cancelled" })
      .where(and(eq(publicationJobs.articleId, id), eq(publicationJobs.status, "pending")));
    if (scheduled) {
      await tx.insert(publicationJobs).values({ articleId: id, runAt: publishedAt });
    }

    // Newsletter on scheduled publication (explicit opt-in in the review dialog).
    if (scheduled && opts.notify) {
      await tx.insert(newsletterIssues).values({
        articleId: id, subject: a.title.trim(), intro: a.description.trim(), status: "queued", scheduledFor: publishedAt, queuedAt: new Date(),
      }).onConflictDoUpdate({
        target: newsletterIssues.articleId,
        set: { scheduledFor: publishedAt, status: "queued", queuedAt: new Date() },
        setWhere: inArray(newsletterIssues.status, ["draft", "queued", "cancelled"]),
      });
    } else if (scheduled && !opts.notify) {
      await tx.update(newsletterIssues).set({ status: "draft", scheduledFor: null })
        .where(and(eq(newsletterIssues.articleId, id), eq(newsletterIssues.status, "queued")));
    }
    return { publishedAt, scheduled, slug: a.slug, wasLive: !!wasLive };
  });
  await refreshMediaVisibility();
  await log("info", "publish", `${result.scheduled ? "Scheduled" : result.wasLive ? "Updated" : "Published"} post ${id}`);
  return result;
}

export async function unpublishArticle(id: string) {
  await db.transaction(async (tx) => {
    await tx.update(articles).set({ status: "draft", notifyOnPublish: false }).where(eq(articles.id, id));
    await tx.update(publicationJobs).set({ status: "cancelled" }).where(and(eq(publicationJobs.articleId, id), eq(publicationJobs.status, "pending")));
    await tx.update(newsletterIssues).set({ status: "draft", scheduledFor: null })
      .where(and(eq(newsletterIssues.articleId, id), eq(newsletterIssues.status, "queued")));
  });
  await clearFeaturedIf(id);
  await refreshMediaVisibility();
  await log("info", "publish", `Unpublished post ${id}`);
}

export async function deleteArticle(id: string) {
  const [a] = await db.select({ status: articles.status }).from(articles).where(eq(articles.id, id));
  if (!a) return;
  if (a.status === "published") throw new EditorialError("Unpublish the post before deleting it.");
  const [sent] = await db.select({ id: newsletterIssues.id }).from(newsletterIssues)
    .where(and(eq(newsletterIssues.articleId, id), ne(newsletterIssues.status, "draft")));
  if (sent) throw new EditorialError("This post has a newsletter record and can't be deleted. Keep it unpublished instead.");
  await db.delete(articles).where(eq(articles.id, id));
  await clearFeaturedIf(id);
}

export async function restoreRevision(articleId: string, revisionId: string) {
  return db.transaction(async (tx) => {
    const [rev] = await tx.select().from(revisions).where(and(eq(revisions.id, revisionId), eq(revisions.articleId, articleId)));
    if (!rev) throw new EditorialError("Revision not found.");
    const [cur] = await tx.select().from(articles).where(eq(articles.id, articleId)).for("update");
    await tx.insert(revisions).values({ articleId, title: cur.title, description: cur.description, content: cur.content, reason: "before-restore" });
    await tx.update(articles).set({ title: rev.title, description: rev.description, content: rev.content, version: cur.version + 1, updatedAt: new Date() })
      .where(eq(articles.id, articleId));
    const doc = rev.content as Doc;
    await tx.delete(sources).where(eq(sources.articleId, articleId));
    const cites = collectCites(doc);
    if (cites.length) await tx.insert(sources).values(cites.map((c, i) => ({ articleId, ...c, position: i })));
    await tx.delete(editorialNotes).where(eq(editorialNotes.articleId, articleId));
    const notes = collectNotes(doc);
    if (notes.length) await tx.insert(editorialNotes).values(notes.map((nn) => ({ articleId, ...nn })));
    return { version: cur.version + 1 };
  });
}

export async function addCorrection(articleId: string, body: string) {
  const text = body.trim();
  if (text.length < 5) throw new EditorialError("Describe the correction.");
  // Corrections are public notes only. They never create or touch a newsletter issue.
  await db.insert(corrections).values({ articleId, body: text.slice(0, 2000) });
  await log("info", "correction", `Correction added to post ${articleId}`);
}

export async function deleteCorrection(articleId: string, correctionId: string) {
  await db.delete(corrections).where(and(eq(corrections.id, correctionId), eq(corrections.articleId, articleId)));
}

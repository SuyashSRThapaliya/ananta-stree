"use server";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { articles, deliveries, newsletterIssues, stories, subscribers, topics } from "@/lib/db/schema";
import { requireOwner } from "@/lib/session";
import {
  addCorrection, createDraft, deleteArticle, deleteCorrection, EditorialError, publishArticle, restoreRevision, unpublishArticle,
} from "@/lib/editorial";
import { getSettings, setSetting, type SiteSettings } from "@/lib/settings";
import { zonedLocalToUtc } from "@/lib/time";
import { slugify } from "@/lib/slug";
import { isCategory } from "@/lib/categories";
import { runDueJobs } from "@/lib/jobs";
import { refreshMediaVisibility } from "@/lib/media";
import { sendEmail } from "@/lib/email/transport";
import { issueEmail } from "@/lib/email/templates";
import { normalizeEmail } from "@/lib/subscribers";
import { log } from "@/lib/log";
import type { Doc } from "@/lib/content/types";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

async function wrap<T extends object>(fn: () => Promise<T>): Promise<Result<T>> {
  await requireOwner();
  try { return { ok: true, ...(await fn()) }; }
  catch (e) {
    if (e instanceof EditorialError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "Something went wrong on the server. Nothing was lost; please try again." };
  }
}
const isId = (s: string) => /^[0-9a-f-]{36}$/.test(s);

export async function newPostAction() {
  await requireOwner();
  const id = await createDraft();
  redirect(`/dashboard/posts/${id}`);
}

export async function publishAction(id: string, opts: { mode: "now" | "schedule"; local?: string; notify?: boolean }) {
  return wrap(async () => {
    if (!isId(id)) throw new EditorialError("Post not found.");
    let at: Date | null = null;
    if (opts.mode === "schedule") {
      if (!opts.local) throw new EditorialError("Choose a date and time.");
      const s = await getSettings();
      at = zonedLocalToUtc(opts.local, s.timezone);
      if (at.getTime() < Date.now() + 60_000) throw new EditorialError("Choose a time at least one minute from now.");
    }
    const r = await publishArticle(id, { at, notify: !!opts.notify });
    if (!r.scheduled) after(() => runDueJobs(20_000).catch(() => undefined));
    revalidatePath("/", "layout");
    return { publishedAt: r.publishedAt.toISOString(), scheduled: r.scheduled, slug: r.slug };
  });
}

export async function unpublishAction(id: string) {
  return wrap(async () => { await unpublishArticle(id); revalidatePath("/", "layout"); return {}; });
}

export async function deleteArticleAction(id: string) {
  const r = await wrap(async () => { await deleteArticle(id); return {}; });
  if (r.ok) redirect("/dashboard");
  return r;
}

export async function addCorrectionAction(id: string, body: string) {
  return wrap(async () => { await addCorrection(id, body); revalidatePath(`/posts`, "layout"); return {}; });
}

export async function deleteCorrectionAction(id: string, correctionId: string) {
  return wrap(async () => { await deleteCorrection(id, correctionId); return {}; });
}

export async function restoreRevisionAction(id: string, revisionId: string) {
  return wrap(async () => restoreRevision(id, revisionId));
}

export async function setFeaturedAction(id: string, on: boolean) {
  return wrap(async () => {
    const s = await getSettings();
    if (on) await setSetting("featuredArticleId", id);
    else if (s.featuredArticleId === id) await setSetting("featuredArticleId", null);
    return {};
  });
}

export async function createTopicAction(name: string, category = "") {
  return wrap(async () => {
    const clean = name.trim().slice(0, 80);
    if (!clean) throw new EditorialError("Name the topic.");
    const slug = slugify(clean);
    if (!slug) throw new EditorialError("Use letters or numbers in the topic name.");
    const cat = isCategory(category) ? category : "";
    const [t] = await db.insert(topics).values({ name: clean, slug, category: cat }).onConflictDoUpdate({ target: topics.slug, set: { name: clean } }).returning();
    return { topic: { id: t.id, name: t.name, slug: t.slug, category: t.category } };
  });
}

export async function updateTopicAction(form: FormData) {
  await requireOwner();
  const id = String(form.get("id"));
  const name = String(form.get("name") ?? "").trim().slice(0, 80);
  const description = String(form.get("description") ?? "").trim().slice(0, 300);
  const cat = String(form.get("category") ?? "");
  if (isId(id) && name) await db.update(topics).set({ name, description, category: isCategory(cat) ? cat : "" }).where(eq(topics.id, id));
  revalidatePath("/dashboard/topics");
}

export async function deleteTopicAction(form: FormData) {
  await requireOwner();
  const id = String(form.get("id"));
  if (isId(id)) await db.delete(topics).where(eq(topics.id, id));
  revalidatePath("/dashboard/topics");
}

export async function saveSettingsAction(patch: Partial<Pick<SiteSettings, "publicationName" | "tagline" | "authorName" | "authorShortBio" | "timezone" | "instagramUrl" | "contactEmail" | "authorTitle" | "authorPhotoId">> & { about?: Doc; authorBio?: Doc }) {
  return wrap(async () => {
    if (patch.timezone !== undefined) {
      try { new Intl.DateTimeFormat("en-US", { timeZone: patch.timezone }); } catch { throw new EditorialError("Unknown time zone."); }
      await setSetting("timezone", patch.timezone);
    }
    for (const k of ["publicationName", "tagline", "authorName", "authorShortBio"] as const) {
      const v = patch[k];
      if (v !== undefined) {
        if (k !== "authorShortBio" && !v.trim()) throw new EditorialError("Fields can't be empty.");
        await setSetting(k, v.trim().slice(0, 600));
      }
    }
    if (patch.instagramUrl !== undefined) {
      const u = patch.instagramUrl.trim();
      if (u && !/^https:\/\/(www\.)?instagram\.com\//i.test(u)) throw new EditorialError("The Instagram link should start with https://www.instagram.com/");
      await setSetting("instagramUrl", u);
    }
    if (patch.contactEmail !== undefined) {
      const e = patch.contactEmail.trim();
      if (e && !normalizeEmail(e)) throw new EditorialError("Enter a valid contact email, or leave it empty.");
      await setSetting("contactEmail", e);
    }
    if (patch.authorTitle !== undefined) await setSetting("authorTitle", patch.authorTitle.trim().slice(0, 120));
    if (patch.authorPhotoId !== undefined) {
      const id = patch.authorPhotoId || null;
      if (id && !isId(id)) throw new EditorialError("Choose the photo again.");
      await setSetting("authorPhotoId", id);
    }
    if (patch.authorBio) {
      if (patch.authorBio.type !== "doc") throw new EditorialError("Invalid bio.");
      if (JSON.stringify(patch.authorBio).length > 200_000) throw new EditorialError("The bio is too long.");
      const { stripPrivate } = await import("@/lib/content/walk");
      await setSetting("authorBio", stripPrivate(patch.authorBio));
    }
    if (patch.authorPhotoId !== undefined || patch.authorBio) await refreshMediaVisibility();
    if (patch.about) {
      if (patch.about.type !== "doc") throw new EditorialError("Invalid About page.");
      const { stripPrivate } = await import("@/lib/content/walk");
      await setSetting("about", stripPrivate(patch.about));
    }
    revalidatePath("/", "layout");
    return {};
  });
}

/* ---------------- Newsletter ---------------- */

export async function createIssueAction(articleId: string) {
  await requireOwner();
  if (!isId(articleId)) return;
  const [a] = await db.select().from(articles).where(eq(articles.id, articleId));
  if (!a || a.status !== "published") return;
  const [row] = await db.insert(newsletterIssues).values({
    articleId, subject: a.publishedTitle ?? a.title, intro: a.publishedDescription ?? "", status: "draft",
  }).onConflictDoNothing().returning({ id: newsletterIssues.id });
  const id = row?.id ?? (await db.select({ id: newsletterIssues.id }).from(newsletterIssues).where(eq(newsletterIssues.articleId, articleId)))[0].id;
  redirect(`/dashboard/newsletter/${id}`);
}

export async function updateIssueAction(issueId: string, subject: string, intro: string) {
  return wrap(async () => {
    const s = subject.trim().slice(0, 200);
    if (!s) throw new EditorialError("Add a subject line.");
    const r = await db.update(newsletterIssues).set({ subject: s, intro: intro.trim().slice(0, 4000) })
      .where(and(eq(newsletterIssues.id, issueId), eq(newsletterIssues.status, "draft"))).returning({ id: newsletterIssues.id });
    if (!r.length) throw new EditorialError("This issue has already been sent and can't be edited.");
    return {};
  });
}

export async function sendTestAction(issueId: string, to: string) {
  return wrap(async () => {
    const email = normalizeEmail(to);
    if (!email) throw new EditorialError("Enter a valid email address for the test.");
    const [issue] = await db.select().from(newsletterIssues).where(eq(newsletterIssues.id, issueId));
    if (!issue) throw new EditorialError("Issue not found.");
    const [a] = await db.select().from(articles).where(eq(articles.id, issue.articleId));
    const s = await getSettings();
    const site = (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
    const mail = issueEmail({
      publication: s.publicationName, title: issue.subject, intro: issue.intro, articleUrl: `${site}/article/${a.publishedSlug ?? a.slug}`,
      unsubscribeUrl: `${site}/subscribe`, siteUrl: site, authorName: s.authorName,
    });
    await sendEmail({ to: email, ...mail, subject: `[Test] ${mail.subject}` });
    await log("info", "newsletter", `Test email sent for issue ${issueId}`);
    return {};
  });
}

export async function sendIssueAction(issueId: string) {
  return wrap(async () => {
    const [issue] = await db.select().from(newsletterIssues).where(eq(newsletterIssues.id, issueId));
    if (!issue) throw new EditorialError("Issue not found.");
    const [a] = await db.select().from(articles).where(eq(articles.id, issue.articleId));
    if (!a || a.status !== "published" || !a.publishedAt || a.publishedAt > new Date()) throw new EditorialError("Publish the post before sending its newsletter.");
    // Only a draft issue can be queued. A second click, a retry or a later edit can never re-send.
    const r = await db.update(newsletterIssues).set({ status: "queued", queuedAt: new Date(), scheduledFor: null })
      .where(and(eq(newsletterIssues.id, issueId), eq(newsletterIssues.status, "draft"))).returning({ id: newsletterIssues.id });
    if (!r.length) throw new EditorialError("This newsletter has already been sent or queued.");
    await log("info", "newsletter", `Issue ${issueId} queued for sending`);
    after(() => runDueJobs(50_000).catch((e) => log("error", "newsletter", (e as Error).message)));
    return {};
  });
}

export async function retryFailedAction(issueId: string) {
  return wrap(async () => {
    await db.update(deliveries).set({ status: "retry", attempts: 0, nextAttemptAt: new Date() })
      .where(and(eq(deliveries.issueId, issueId), eq(deliveries.status, "failed")));
    await db.update(newsletterIssues).set({ status: "sending" }).where(and(eq(newsletterIssues.id, issueId), eq(newsletterIssues.status, "needs_attention")));
    after(() => runDueJobs(50_000).catch(() => undefined));
    return {};
  });
}

export async function runJobsNowAction() {
  return wrap(async () => runDueJobs(30_000));
}

export async function removeSubscriberAction(form: FormData) {
  await requireOwner();
  const id = String(form.get("id"));
  if (isId(id)) await db.delete(subscribers).where(eq(subscribers.id, id));
  revalidatePath("/dashboard/subscribers");
}


/* ---------------- Community stories ---------------- */

export async function moderateStoryAction(form: FormData) {
  await requireOwner();
  const id = String(form.get("id"));
  const op = String(form.get("op"));
  if (!isId(id)) return;
  if (op === "approve") await db.update(stories).set({ status: "approved", approvedAt: new Date(), updatedAt: new Date() }).where(eq(stories.id, id));
  else if (op === "hide") await db.update(stories).set({ status: "rejected", updatedAt: new Date() }).where(eq(stories.id, id));
  else if (op === "delete") await db.delete(stories).where(eq(stories.id, id));
  revalidatePath("/dashboard/stories");
  revalidatePath("/community");
}

export async function editStoryAction(form: FormData) {
  await requireOwner();
  const id = String(form.get("id"));
  const title = String(form.get("title") ?? "").trim().slice(0, 160);
  const content = String(form.get("content") ?? "").trim().slice(0, 10000);
  const authorName = String(form.get("authorName") ?? "").trim().slice(0, 80);
  if (isId(id) && title && content && authorName) {
    await db.update(stories).set({ title, content, authorName, updatedAt: new Date() }).where(eq(stories.id, id));
  }
  revalidatePath("/dashboard/stories");
}

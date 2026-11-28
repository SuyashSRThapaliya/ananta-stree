import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "./db";
import { articles, deliveries, newsletterIssues, subscribers } from "./db/schema";
import { PermanentSendError, sendEmail } from "./email/transport";
import { issueEmail } from "./email/templates";
import { getSettings } from "./settings";
import { refreshMediaVisibility } from "./media";
import { log } from "./log";

const MAX_ATTEMPTS = 5;
const STALE_LOCK = sql`now() - interval '10 minutes'`;
const siteUrl = () => (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

/** 1. Scheduled publications whose time has come. Visibility is time-based, so this records completion. */
export async function runPublicationJobs() {
  const claimed = await db.execute<{ id: string; article_id: string }>(sql`
    update publication_jobs set status = 'running', locked_at = now(), attempts = attempts + 1
    where id in (
      select id from publication_jobs
      where (status = 'pending' and run_at <= now()) or (status = 'running' and locked_at < ${STALE_LOCK})
      order by run_at limit 25 for update skip locked)
    returning id, article_id`);
  if (!claimed.rows.length) return 0;
  for (const job of claimed.rows) {
    try {
      const [a] = await db.select({ status: articles.status, publishedAt: articles.publishedAt }).from(articles).where(eq(articles.id, job.article_id));
      const ok = a && a.status === "published" && a.publishedAt && a.publishedAt <= new Date();
      await db.execute(sql`update publication_jobs set status = ${ok ? "done" : "cancelled"}, completed_at = now() where id = ${job.id} and status = 'running'`);
      if (ok) await log("info", "schedule", `Scheduled post ${job.article_id} is now public`);
    } catch (e) {
      await db.execute(sql`update publication_jobs set status = 'pending', last_error = ${(e as Error).message}, run_at = now() + interval '1 minute' where id = ${job.id}`);
      await log("error", "schedule", `Publication job ${job.id} failed: ${(e as Error).message}`);
    }
  }
  await refreshMediaVisibility();
  return claimed.rows.length;
}

/** 2. Start queued issues: create one delivery record per confirmed subscriber, atomically. */
export async function startQueuedIssues() {
  let started = 0;
  for (;;) {
    const res = await db.transaction(async (tx) => {
      const claimed = await tx.execute<{ id: string; article_id: string }>(sql`
        select i.id, i.article_id from newsletter_issues i
        where i.status = 'queued' and (i.scheduled_for is null or i.scheduled_for <= now())
        order by i.queued_at limit 1 for update skip locked`);
      const issue = claimed.rows[0];
      if (!issue) return null;
      const [a] = await tx.select({ status: articles.status, publishedAt: articles.publishedAt }).from(articles).where(eq(articles.id, issue.article_id));
      if (!a || a.status !== "published" || !a.publishedAt || a.publishedAt > new Date()) {
        await tx.update(newsletterIssues).set({ status: "needs_attention" }).where(eq(newsletterIssues.id, issue.id));
        return { id: issue.id, skipped: true };
      }
      await tx.execute(sql`
        insert into deliveries (issue_id, subscriber_id)
        select ${issue.id}, id from subscribers where status = 'confirmed'
        on conflict (issue_id, subscriber_id) do nothing`);
      await tx.update(newsletterIssues).set({ status: "sending", startedAt: sql`coalesce(started_at, now())` }).where(eq(newsletterIssues.id, issue.id));
      return { id: issue.id, skipped: false };
    });
    if (!res) break;
    if (res.skipped) await log("warn", "newsletter", `Issue ${res.id} needs attention: its post is not public`);
    else { started++; await log("info", "newsletter", `Issue ${res.id} started sending`); }
  }
  return started;
}

/** 3. Send pending deliveries. Each delivery is claimed with SKIP LOCKED and sent with an idempotency key. */
export async function sendPendingDeliveries(budgetMs = 40_000) {
  const deadline = Date.now() + budgetMs;
  const settings = await getSettings();
  const pace = process.env.EMAIL_TRANSPORT === "resend" ? 550 : 0; // Resend's default limit is 2 requests/second
  let sent = 0;
  while (Date.now() < deadline) {
    const claimed = await db.execute<{ id: string; issue_id: string; subscriber_id: string; attempts: number }>(sql`
      update deliveries set status = 'sending', locked_at = now(), attempts = attempts + 1
      where id in (
        select id from deliveries
        where (status in ('pending','retry') and next_attempt_at <= now())
           or (status = 'sending' and locked_at < ${STALE_LOCK})
        order by created_at limit 20 for update skip locked)
      returning id, issue_id, subscriber_id, attempts`);
    if (!claimed.rows.length) break;
    for (const d of claimed.rows) {
      const [sub] = await db.select().from(subscribers).where(eq(subscribers.id, d.subscriber_id));
      // Honour unsubscribes and suppressions right up to the moment of sending.
      if (!sub || sub.status !== "confirmed") {
        await db.update(deliveries).set({ status: "skipped", lockedAt: null }).where(eq(deliveries.id, d.id));
        continue;
      }
      const [issue] = await db.select().from(newsletterIssues).where(eq(newsletterIssues.id, d.issue_id));
      const [a] = await db.select({ slug: articles.publishedSlug, title: articles.publishedTitle }).from(articles).where(eq(articles.id, issue.articleId));
      const mail = issueEmail({
        publication: settings.publicationName, title: issue.subject || a.title || "", intro: issue.intro,
        articleUrl: `${siteUrl()}/article/${a.slug}`, unsubscribeUrl: `${siteUrl()}/unsubscribe/${sub.unsubscribeToken}`,
        siteUrl: siteUrl(), authorName: settings.authorName,
      });
      try {
        const r = await sendEmail({
          to: sub.email, ...mail, idempotencyKey: `delivery-${d.id}`,
          headers: {
            "List-Unsubscribe": `<${siteUrl()}/api/unsubscribe/${sub.unsubscribeToken}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        });
        await db.update(deliveries).set({ status: "sent", providerMessageId: r.id, sentAt: new Date(), lockedAt: null, lastError: null })
          .where(eq(deliveries.id, d.id));
        sent++;
      } catch (e) {
        const permanent = e instanceof PermanentSendError || d.attempts >= MAX_ATTEMPTS;
        const backoffMin = Math.min(60, 2 ** d.attempts);
        await db.update(deliveries).set({
          status: permanent ? "failed" : "retry", lockedAt: null, lastError: (e as Error).message.slice(0, 500),
          nextAttemptAt: sql`now() + make_interval(mins => ${backoffMin})`,
        }).where(eq(deliveries.id, d.id));
        await log(permanent ? "error" : "warn", "newsletter", `Delivery ${d.id} ${permanent ? "failed" : "will retry"}: ${(e as Error).message}`);
      }
      if (pace) await new Promise((r) => setTimeout(r, pace));
    }
  }
  return sent;
}

/** 4. Mark issues complete (or needing attention) once nothing is left to send. */
export async function finalizeIssues() {
  const res = await db.execute<{ id: string; status: string }>(sql`
    update newsletter_issues i set
      status = case when exists (select 1 from deliveries d where d.issue_id = i.id and d.status in ('failed','bounced','complained')) then 'needs_attention' else 'sent' end,
      completed_at = now()
    where i.status = 'sending'
      and not exists (select 1 from deliveries d where d.issue_id = i.id and d.status in ('pending','retry','sending'))
    returning i.id, i.status`);
  for (const r of res.rows) await log(r.status === "sent" ? "info" : "warn", "newsletter", `Issue ${r.id} finished: ${r.status}`);
  return res.rows.length;
}

/** Everything the worker / cron tick does. Safe to run concurrently and repeatedly. */
export async function runDueJobs(budgetMs = 40_000) {
  const published = await runPublicationJobs();
  const started = await startQueuedIssues();
  const sent = await sendPendingDeliveries(budgetMs);
  const finished = await finalizeIssues();
  return { published, started, sent, finished };
}

export async function issueStats(issueIds: string[]) {
  if (!issueIds.length) return new Map<string, Record<string, number>>();
  const rows = await db.select({ issueId: deliveries.issueId, status: deliveries.status, n: sql<number>`count(*)` })
    .from(deliveries).where(inArray(deliveries.issueId, issueIds)).groupBy(deliveries.issueId, deliveries.status);
  const map = new Map<string, Record<string, number>>();
  for (const r of rows) map.set(r.issueId, { ...(map.get(r.issueId) ?? {}), [r.status]: Number(r.n) });
  return map;
}

export { and, inArray };

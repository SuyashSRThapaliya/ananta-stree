import Link from "next/link";
import { notFound } from "next/navigation";
import { count, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { articles, deliveries, newsletterIssues, subscribers } from "@/lib/db/schema";
import { getSettings } from "@/lib/settings";
import { issueEmail } from "@/lib/email/templates";
import { issueStats } from "@/lib/jobs";
import { STATUS_LABEL } from "@/lib/newsletter-labels";
import { IssueEditor } from "./IssueEditor";

export default async function IssuePage({ params }: { params: Promise<{ issueId: string }> }) {
  const { issueId } = await params;
  if (!/^[0-9a-f-]{36}$/.test(issueId)) notFound();
  const [issue] = await db.select().from(newsletterIssues).where(eq(newsletterIssues.id, issueId));
  if (!issue) notFound();
  const [a] = await db.select().from(articles).where(eq(articles.id, issue.articleId));
  const s = await getSettings();
  const [[{ n }], stats, failures] = await Promise.all([
    db.select({ n: count() }).from(subscribers).where(eq(subscribers.status, "confirmed")),
    issueStats([issueId]),
    db.select({ status: deliveries.status, lastError: deliveries.lastError, attempts: deliveries.attempts }).from(deliveries)
      .where(eq(deliveries.issueId, issueId)).limit(500),
  ]);
  const site = (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const preview = issueEmail({
    publication: s.publicationName, title: issue.subject, intro: issue.intro, articleUrl: `${site}/article/${a.publishedSlug}`,
    unsubscribeUrl: `${site}/unsubscribe/example`, siteUrl: site, authorName: s.authorName,
  });
  const st = stats.get(issueId) ?? {};
  const problems = failures.filter((f) => ["failed", "bounced", "complained", "retry"].includes(f.status));
  return (
    <>
      <div className="dash-head">
        <h1>Newsletter: {a.publishedTitle}</h1>
        <span className={`issue-status ${issue.status}`} data-testid="issue-status">{STATUS_LABEL[issue.status] ?? issue.status}</span>
      </div>
      <p className="dash-help"><Link href="/dashboard/newsletter">← All newsletters</Link> · <Link href={`/dashboard/posts/${a.id}`}>Edit post</Link></p>
      {issue.status !== "draft" && (
        <section className="dash-card">
          <h2>Delivery</h2>
          <p data-testid="delivery-stats">{st.sent ?? 0} sent · {st.pending ?? 0} waiting · {(st.retry ?? 0) + (st.sending ?? 0)} in progress · {st.failed ?? 0} failed · {st.bounced ?? 0} bounced · {st.complained ?? 0} complaints · {st.skipped ?? 0} skipped (unsubscribed before sending)</p>
          {problems.length > 0 && <ul className="log-list">{problems.slice(0, 10).map((p, i) => <li key={i} className="log-warn">{p.status}: {p.lastError ?? "no details"} ({p.attempts} attempt(s))</li>)}</ul>}
        </section>
      )}
      <IssueEditor
        issueId={issueId} status={issue.status} subject={issue.subject} intro={issue.intro} subscriberCount={Number(n)}
        previewHtml={preview.html} articleLive={a.status === "published" && !!a.publishedAt && a.publishedAt <= new Date()} hasFailures={(st.failed ?? 0) > 0}
      />
    </>
  );
}

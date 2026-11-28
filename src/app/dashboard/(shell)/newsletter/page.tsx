import Link from "next/link";
import { and, count, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { articles, jobLog, newsletterIssues, subscribers } from "@/lib/db/schema";
import { getSettings } from "@/lib/settings";
import { issueStats } from "@/lib/jobs";
import { createIssueAction } from "../../actions";
import { RunJobs } from "./RunJobs";
import { STATUS_LABEL } from "@/lib/newsletter-labels";


export default async function Newsletter() {
  const s = await getSettings();
  const [issues, [{ n: confirmed }], unsent, logs] = await Promise.all([
    db.select({ id: newsletterIssues.id, subject: newsletterIssues.subject, status: newsletterIssues.status, createdAt: newsletterIssues.createdAt,
      completedAt: newsletterIssues.completedAt, scheduledFor: newsletterIssues.scheduledFor })
      .from(newsletterIssues).orderBy(desc(newsletterIssues.createdAt)),
    db.select({ n: count() }).from(subscribers).where(eq(subscribers.status, "confirmed")),
    db.select({ id: articles.id, title: articles.publishedTitle }).from(articles)
      .leftJoin(newsletterIssues, eq(newsletterIssues.articleId, articles.id))
      .where(and(eq(articles.status, "published"), sql`${articles.publishedAt} <= now()`, isNull(newsletterIssues.id)))
      .orderBy(desc(articles.publishedAt)),
    db.select().from(jobLog).where(sql`${jobLog.scope} in ('newsletter','webhook','schedule')`).orderBy(desc(jobLog.createdAt)).limit(15),
  ]);
  const stats = await issueStats(issues.map((i) => i.id));
  const fmt = (d: Date) => new Intl.DateTimeFormat("en-US", { timeZone: s.timezone, dateStyle: "medium", timeStyle: "short" }).format(d);
  return (
    <>
      <div className="dash-head"><h1>Newsletter</h1><span className="dash-stat" data-testid="subscriber-count"><strong>{Number(confirmed)}</strong> confirmed subscriber{Number(confirmed) === 1 ? "" : "s"}</span></div>
      <p className="dash-help">Each published post can be emailed to subscribers once. Publishing never sends email by itself, and edits or corrections never send again.</p>

      {unsent.length > 0 && (
        <section className="dash-card">
          <h2>Published posts not yet emailed</h2>
          <ul className="simple-list">
            {unsent.map((a) => (
              <li key={a.id}>
                <span>{a.title}</span>
                <form action={createIssueAction.bind(null, a.id)}><button className="ed-btn primary" type="submit">Prepare newsletter</button></form>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="dash-card">
        <h2>Issues</h2>
        {issues.length === 0 ? <p className="dash-help">No newsletters yet.</p> : (
          <table className="dash-table">
            <thead><tr><th scope="col">Subject</th><th scope="col">Status</th><th scope="col">Delivered</th><th scope="col">Date</th></tr></thead>
            <tbody>
              {issues.map((i) => {
                const st = stats.get(i.id) ?? {};
                return (
                  <tr key={i.id}>
                    <th scope="row"><Link href={`/dashboard/newsletter/${i.id}`}>{i.subject}</Link></th>
                    <td><span className={`issue-status ${i.status}`}>{STATUS_LABEL[i.status] ?? i.status}</span>{i.status === "queued" && i.scheduledFor && <span className="ed-help"> · at {fmt(i.scheduledFor)}</span>}</td>
                    <td>{(st.sent ?? 0)} sent{st.failed ? ` · ${st.failed} failed` : ""}{st.bounced ? ` · ${st.bounced} bounced` : ""}{st.skipped ? ` · ${st.skipped} skipped` : ""}</td>
                    <td>{fmt(i.completedAt ?? i.createdAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      <section className="dash-card">
        <h2>Activity</h2>
        <RunJobs />
        {logs.length === 0 ? <p className="dash-help">No activity yet.</p> : (
          <ul className="log-list">{logs.map((l) => <li key={l.id} className={`log-${l.level}`}><time>{fmt(l.createdAt)}</time> {l.message}</li>)}</ul>
        )}
      </section>
    </>
  );
}

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { articles, newsletterIssues } from "@/lib/db/schema";
import { createIssueAction } from "../../../actions";

export default async function NewIssue({ searchParams }: { searchParams: Promise<{ article?: string }> }) {
  const id = (await searchParams).article ?? "";
  if (!/^[0-9a-f-]{36}$/.test(id)) redirect("/dashboard/newsletter");
  const [existing] = await db.select({ id: newsletterIssues.id }).from(newsletterIssues).where(eq(newsletterIssues.articleId, id));
  if (existing) redirect(`/dashboard/newsletter/${existing.id}`);
  const [a] = await db.select({ title: articles.publishedTitle, status: articles.status }).from(articles).where(eq(articles.id, id));
  if (!a || a.status !== "published") redirect("/dashboard/newsletter");
  return (
    <>
      <div className="dash-head"><h1>Prepare newsletter</h1></div>
      <section className="dash-card">
        <p>Create the newsletter for <strong>{a.title}</strong>? Nothing is sent until you click <em>Send to subscribers</em> on the next screen.</p>
        <form action={createIssueAction.bind(null, id)}><button className="ed-btn primary" type="submit" data-testid="create-issue">Create newsletter</button></form>
      </section>
    </>
  );
}

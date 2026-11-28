import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/lib/db";
import { stories } from "@/lib/db/schema";
import { getSettings } from "@/lib/settings";
import { editStoryAction, moderateStoryAction } from "../../actions";

const TABS = [["pending", "Waiting for review"], ["approved", "Published"], ["rejected", "Hidden"]] as const;

export default async function Stories({ searchParams }: { searchParams: Promise<{ status?: string; edit?: string }> }) {
  const sp = await searchParams;
  const status = TABS.some(([k]) => k === sp.status) ? sp.status! : "pending";
  const s = await getSettings();
  const rows = await db.select().from(stories).where(eq(stories.status, status)).orderBy(desc(stories.submittedAt));
  const fmt = (d: Date) => new Intl.DateTimeFormat("en-US", { timeZone: s.timezone, dateStyle: "medium", timeStyle: "short" }).format(d);
  return (
    <>
      <div className="dash-head">
        <h1>Community stories</h1>
        <div className="dash-tabs" role="tablist">
          {TABS.map(([k, label]) => (
            <Link key={k} role="tab" aria-selected={status === k} className={status === k ? "active" : ""} href={`/dashboard/stories?status=${k}`}>{label}</Link>
          ))}
        </div>
      </div>
      <p className="dash-help">Stories readers submit on the Community page wait here. Only approved stories appear on the site (newest first), with the author&rsquo;s name but never their email.</p>
      {rows.length === 0 && <p className="dash-empty">{status === "pending" ? "No stories waiting for review." : "Nothing here yet."}</p>}
      {rows.map((r) => (
        <article key={r.id} className="story-card" data-testid="story-card">
          <header>
            <span><strong>{r.authorName}</strong> · <a href={`mailto:${r.authorEmail}`}>{r.authorEmail}</a></span>
            <span>Submitted {fmt(r.submittedAt)}{r.approvedAt ? ` · Published ${fmt(r.approvedAt)}` : ""}</span>
          </header>
          {sp.edit === r.id ? (
            <form action={editStoryAction}>
              <input type="hidden" name="id" value={r.id} />
              <label className="ed-field"><span className="ed-field-label">Title</span><input name="title" defaultValue={r.title} /></label>
              <label className="ed-field"><span className="ed-field-label">Name shown</span><input name="authorName" defaultValue={r.authorName} /></label>
              <label className="ed-field"><span className="ed-field-label">Story</span><textarea name="content" rows={8} defaultValue={r.content} /></label>
              <div className="ed-row"><button className="ed-btn primary" type="submit">Save changes</button><Link className="ed-btn ghost" href={`/dashboard/stories?status=${status}`}>Cancel</Link></div>
            </form>
          ) : (
            <>
              <h3>{r.title}</h3>
              <p>{r.content}</p>
              <div className="ed-row">
                {r.status !== "approved" && (
                  <form action={moderateStoryAction}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="op" value="approve" />
                    <button className="ed-btn primary" type="submit">Approve &amp; publish</button></form>
                )}
                {r.status !== "rejected" && (
                  <form action={moderateStoryAction}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="op" value="hide" />
                    <button className="ed-btn" type="submit">{r.status === "approved" ? "Unpublish" : "Hide"}</button></form>
                )}
                <Link className="ed-btn" href={`/dashboard/stories?status=${status}&edit=${r.id}`}>Edit</Link>
                <form action={moderateStoryAction}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="op" value="delete" />
                  <button className="ed-btn ghost danger" type="submit">Delete</button></form>
              </div>
            </>
          )}
        </article>
      ))}
    </>
  );
}

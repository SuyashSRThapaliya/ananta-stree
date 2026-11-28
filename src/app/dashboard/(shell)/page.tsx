import Link from "next/link";
import { desc, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { articles } from "@/lib/db/schema";
import { getSettings } from "@/lib/settings";
import { topicsForArticles } from "@/lib/articles";
import { Icon } from "@/editor/icons";
import { categoryTitle } from "@/lib/categories";
import { newPostAction } from "../actions";

type Filter = "all" | "drafts" | "scheduled" | "published";

export default async function Posts({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const filter = ((await searchParams).filter ?? "all") as Filter;
  const s = await getSettings();
  const rows = await db.select({
    id: articles.id, title: articles.title, description: articles.description, status: articles.status, publishedAt: articles.publishedAt,
    updatedAt: articles.updatedAt, publishedSlug: articles.publishedSlug, publicUpdatedAt: articles.publicUpdatedAt, category: articles.category,
    live: sql<boolean>`${articles.status} = 'published' and ${articles.publishedAt} <= now()`,
  }).from(articles).orderBy(desc(articles.updatedAt));
  const state = (r: (typeof rows)[number]) => (r.status !== "published" ? "draft" : r.live ? "published" : "scheduled");
  const counts = { all: rows.length, drafts: 0, scheduled: 0, published: 0 };
  for (const r of rows) counts[state(r) === "draft" ? "drafts" : (state(r) as "scheduled" | "published")]++;
  const shown = rows.filter((r) => filter === "all" || (filter === "drafts" ? state(r) === "draft" : state(r) === filter));
  const tmap = await topicsForArticles(shown.map((r) => r.id));
  const fmt = (d: Date) => new Intl.DateTimeFormat("en-US", { timeZone: s.timezone, dateStyle: "medium", timeStyle: "short" }).format(d);

  return (
    <>
      <div className="dash-head">
        <h1>Posts</h1>
        <div className="dash-tabs" role="tablist" aria-label="Filter posts">
          {(["all", "drafts", "scheduled", "published"] as const).map((f) => (
            <Link key={f} href={f === "all" ? "/dashboard" : `/dashboard?filter=${f}`} role="tab" aria-selected={filter === f} className={filter === f ? "active" : ""}>
              {f[0].toUpperCase() + f.slice(1)} <span>{counts[f]}</span>
            </Link>
          ))}
        </div>
      </div>
      {shown.length === 0 ? (
        <div className="dash-empty">
          <p>{filter === "all" ? "No posts yet." : `No ${filter} posts.`}</p>
          <form action={newPostAction}><button className="ed-publish" type="submit">Write your first post</button></form>
        </div>
      ) : (
        <ul className="post-list">
          {shown.map((r) => {
            const st = state(r);
            const pending = st === "published" && r.publicUpdatedAt && r.updatedAt.getTime() - r.publicUpdatedAt.getTime() > 5000;
            return (
              <li key={r.id}>
                <div className="post-main">
                  <Link href={`/dashboard/posts/${r.id}`} className="post-title">{r.title || "(Untitled)"}</Link>
                  <div className="post-meta">
                    <span className="post-topic" style={{ background: "#fce8d5", color: "#c25b00" }}>{categoryTitle(r.category)}</span>
                    {(tmap.get(r.id) ?? []).map((t) => <span key={t.slug} className="post-topic">{t.name}</span>)}
                    {r.description && <span className="post-desc">{r.description}</span>}
                  </div>
                </div>
                <div className="post-side">
                  <span className={`post-status ${st}`}>{st === "draft" ? "Draft" : st === "scheduled" ? "Scheduled" : "Published"}</span>
                  <span className="post-date">
                    {st === "draft" ? `Edited ${fmt(r.updatedAt)}` : st === "scheduled" ? `Goes live ${fmt(r.publishedAt!)}` : fmt(r.publishedAt!)}
                  </span>
                  {pending && <span className="post-pending">Unpublished edits</span>}
                  <span className="post-actions">
                    <Link href={`/dashboard/posts/${r.id}`} aria-label={`Edit ${r.title || "untitled post"}`} title="Edit"><Icon name="pencil" size={18} /></Link>
                    <Link href={`/dashboard/posts/${r.id}/preview`} aria-label={`Preview ${r.title || "untitled post"}`} title="Preview"><Icon name="eye" size={18} /></Link>
                    {st === "published" && <a href={`/article/${r.publishedSlug}`} target="_blank" rel="noopener" aria-label={`View ${r.title} on the site`} title="View"><Icon name="open" size={18} /></a>}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

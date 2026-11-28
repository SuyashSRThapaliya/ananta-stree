"use client";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import type { Editor } from "@tiptap/react";
import type { NoteInfo, WorkingState } from "./EditorApp";
import { MediaPicker } from "./Dialogs";
import { ARTICLE_KINDS } from "@/lib/content/types";
import { CATEGORIES } from "@/lib/categories";
import {
  addCorrectionAction, createTopicAction, deleteCorrectionAction, restoreRevisionAction, unpublishAction, deleteArticleAction,
} from "@/app/dashboard/actions";

export type SidebarProps = {
  articleId: string;
  slug: string;
  topics: { id: string; name: string; slug: string; category: string }[];
  defaultAuthor: string;
  selectedTopicIds: string[];
  publishedPosts: { id: string; title: string }[];
  revisions: { id: string; reason: string; createdAt: string; title: string }[];
  corrections: { id: string; body: string; createdAt: string }[];
  issue: { id: string; status: string } | null;
  featured: boolean;
  timezone: string;
  timezoneLabel: string;
  siteUrl: string;
  editor: Editor;
  state: WorkingState;
  set: (p: Partial<WorkingState>) => void;
  notes: NoteInfo[];
  figureMedia: string[];
  onFocusNote: (id: string) => void;
  onRemoveNote: (id: string) => void;
  onSlugSave: (slug: string) => Promise<string | null>;
  status: { status: string; publishedAt: string | null; publishedSlug: string | null; dirtySincePublish: boolean };
  onStatusChange: (s: Partial<SidebarProps["status"]>) => void;
  flush: () => Promise<boolean>;
};

function Section({ title, children, open: initial = false, count, testId }: { title: string; children: ReactNode; open?: boolean; count?: number; testId?: string }) {
  const [open, setOpen] = useState(initial);
  return (
    <section className="sb-section" data-testid={testId}>
      <h3>
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <span>{title}{count ? <span className="sb-count">{count}</span> : null}</span>
          <span aria-hidden="true" className={`sb-caret ${open ? "open" : ""}`}>▾</span>
        </button>
      </h3>
      {open && <div className="sb-body">{children}</div>}
    </section>
  );
}

const REASONS: Record<string, string> = {
  autosave: "Autosave", manual: "Saved", publish: "Published", update: "Public update", "before-restore": "Before restore",
};

export function Sidebar(p: SidebarProps) {
  const [topics, setTopics] = useState(p.topics);
  const [newTopic, setNewTopic] = useState("");
  const [slug, setSlug] = useState(p.slug);
  const [slugMsg, setSlugMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [correction, setCorrection] = useState("");
  const [corrections, setCorrections] = useState(p.corrections);
  const [msg, setMsg] = useState("");
  const tz = p.timezone;
  const fmt = (d: string) => new Intl.DateTimeFormat("en-US", { timeZone: tz, dateStyle: "medium", timeStyle: "short" }).format(new Date(d));
  const live = p.status.status === "published" && p.status.publishedAt && new Date(p.status.publishedAt) <= new Date();
  const scheduled = p.status.status === "published" && p.status.publishedAt && new Date(p.status.publishedAt) > new Date();

  return (
    <aside className="ed-sidebar" aria-label="Post settings">
      <h2 className="sb-title">Post settings</h2>
      {msg && <p className="ed-error" role="alert">{msg}</p>}

      <Section title="Status" open testId="sb-status">
        <p className="sb-status-line">
          {live ? <>Published {p.status.publishedAt && fmt(p.status.publishedAt)}</> : scheduled ? <>Scheduled for {fmt(p.status.publishedAt!)}</> : "Draft. Not visible to readers."}
        </p>
        <p className="ed-help">Times shown in {p.timezoneLabel}.</p>
        {live && p.status.publishedSlug && (
          <p><a href={`/article/${p.status.publishedSlug}`} target="_blank" rel="noopener">View public post ↗</a></p>
        )}
        {live && p.status.dirtySincePublish && <p className="ed-help">You have edits that aren&rsquo;t public yet. Click <strong>Update</strong> to publish them.</p>}
        {(live || scheduled) && (
          <button type="button" className="ed-btn ghost danger" onClick={async () => {
            if (!confirm("Unpublish this post? It will disappear from the site, feeds and search. Its links will stop working until you publish again.")) return;
            const r = await unpublishAction(p.articleId);
            if (r.ok) p.onStatusChange({ status: "draft" }); else setMsg(r.error);
          }}>Unpublish</button>
        )}
        {!live && !scheduled && (
          <button type="button" className="ed-btn ghost danger" onClick={async () => {
            if (!confirm("Delete this draft permanently?")) return;
            const r = await deleteArticleAction(p.articleId);
            if (r && !r.ok) setMsg(r.error);
          }}>Delete draft</button>
        )}
      </Section>

      <Section title="Category" open testId="sb-category">
        <label className="ed-field"><span className="ed-field-label">Section of the site</span>
          <span className="ed-help">Where this post appears in the menu (Nourish, Soothe, Love or Philosophy).</span>
          <select value={p.state.category} onChange={(e) => p.set({ category: e.target.value })} data-testid="category-select">
            {CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.title}</option>)}
          </select>
        </label>
      </Section>

      <Section title="Topics" open count={p.state.topicIds.length} testId="sb-topics">
        <p className="ed-help">Topics become the filters on the section page and the sub-items in the menu.</p>
        <fieldset className="sb-checks">
          <legend className="visually-hidden">Topics</legend>
          {[p.state.category, ...CATEGORIES.map((c) => c.slug).filter((c) => c !== p.state.category), ""].map((cat) => {
            const group = topics.filter((t) => t.category === cat);
            if (!group.length) return null;
            return (
              <div key={cat || "general"}>
                <p className="sb-group">{cat ? CATEGORIES.find((c) => c.slug === cat)?.title : "Other topics"}</p>
                {group.map((t) => (
                  <label key={t.id}>
                    <input type="checkbox" checked={p.state.topicIds.includes(t.id)}
                      onChange={(e) => p.set({ topicIds: e.target.checked ? [...p.state.topicIds, t.id] : p.state.topicIds.filter((x) => x !== t.id) })} />
                    {t.name}
                  </label>
                ))}
              </div>
            );
          })}
        </fieldset>
        <div className="ed-row">
          <input aria-label="New topic name" placeholder="New topic" value={newTopic} onChange={(e) => setNewTopic(e.target.value)} />
          <button type="button" className="ed-btn" disabled={!newTopic.trim()} onClick={async () => {
            const r = await createTopicAction(newTopic, p.state.category);
            if (!r.ok) return setMsg(r.error);
            if (!topics.some((t) => t.id === r.topic.id)) setTopics([...topics, { ...r.topic, category: r.topic.category ?? "" }]);
            p.set({ topicIds: [...new Set([...p.state.topicIds, r.topic.id])] });
            setNewTopic("");
          }}>Add</button>
        </div>
      </Section>

      <Section title="Permalink" testId="sb-permalink">
        <label className="ed-field"><span className="ed-field-label">URL</span>
          <span className="sb-url"><span>/article/</span><input value={slug} onChange={(e) => { setSlug(e.target.value); setSlugMsg(null); }} data-testid="slug-input" /></span>
        </label>
        <div className="ed-row">
          <button type="button" className="ed-btn" onClick={() => setSlug(p.state.title ? p.state.title.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) : slug)}>Use title</button>
          <button type="button" className="ed-btn primary" disabled={slug === p.slug} data-testid="slug-save" onClick={async () => {
            const err = await p.onSlugSave(slug.trim());
            setSlugMsg(err ? { ok: false, text: err } : { ok: true, text: live ? "Saved. Click Update to make the new URL public; the old link will keep working." : "URL saved." });
          }}>Save URL</button>
        </div>
        {slugMsg && <p className={slugMsg.ok ? "ed-help" : "ed-error"} role="status">{slugMsg.text}</p>}
      </Section>

      <Section title="Description" open={!p.state.description} testId="sb-description">
        <label className="ed-field"><span className="ed-field-label">Short description</span>
          <span className="ed-help">Shown under the title, in lists, search results and social previews. One or two sentences.</span>
          <textarea rows={3} maxLength={500} value={p.state.description} onChange={(e) => p.set({ description: e.target.value })} data-testid="description-input" />
        </label>
      </Section>

      <Section title="Featured image">
        <MediaPicker label="Image for the homepage and social previews" value={p.state.featuredMediaId ?? ""} onChange={(id) => p.set({ featuredMediaId: id || null })} />
        {p.figureMedia.length > 0 && (
          <div className="ed-row" style={{ flexWrap: "wrap" }}>
            <span className="ed-help">Or use a figure from this post (keeps its caption and alt text):</span>
            {p.figureMedia.map((id) => (
              <button type="button" key={id} className={`sb-thumb ${p.state.featuredMediaId === id ? "selected" : ""}`} onClick={() => p.set({ featuredMediaId: id })}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/media/${id}/preview.webp`} alt="Figure from this post" />
              </button>
            ))}
          </div>
        )}
      </Section>

      <Section title="Related reading">
        <label className="ed-field"><span className="ed-field-label">&ldquo;Read next&rdquo; at the end of the post</span>
          <select value={p.state.relatedArticleId ?? ""} onChange={(e) => p.set({ relatedArticleId: e.target.value || null })} data-testid="related-select">
            <option value="">None</option>
            {p.publishedPosts.filter((e) => e.id !== p.articleId).map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
          </select>
        </label>
      </Section>

      <Section title="Author">
        <label className="ed-field"><span className="ed-field-label">Author name shown on this post</span>
          <span className="ed-help">Leave empty to use &ldquo;{p.defaultAuthor}&rdquo;. Useful for guest writers.</span>
          <input value={p.state.authorName} onChange={(e) => p.set({ authorName: e.target.value })} placeholder={p.defaultAuthor} data-testid="author-input" />
        </label>
      </Section>

      <Section title="Post type & layout">
        <label className="ed-field"><span className="ed-field-label">Type</span>
          <select value={p.state.kind} onChange={(e) => p.set({ kind: e.target.value })}>
            {Object.entries(ARTICLE_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="ed-field"><span className="ed-field-label">Layout</span>
          <select value={p.state.layout} onChange={(e) => p.set({ layout: e.target.value })}>
            <option value="standard">Standard</option>
            <option value="literary">Literary (uninterrupted reading)</option>
          </select>
        </label>
      </Section>

      <Section title="Private notes" count={p.notes.length} testId="sb-notes">
        {p.notes.length === 0 ? <p className="ed-help">Select a passage and click the note button in the toolbar. Notes are never published.</p> : (
          <ul className="sb-list">
            {p.notes.map((n) => (
              <li key={n.noteId}>
                <q>{n.passage.slice(0, 80)}</q>
                <p>{n.note}</p>
                <div className="ed-row">
                  <button type="button" className="ed-btn ghost" onClick={() => p.onFocusNote(n.noteId)}>Go to passage</button>
                  <button type="button" className="ed-btn ghost danger" onClick={() => p.onRemoveNote(n.noteId)}>Delete</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Corrections" count={corrections.length} testId="sb-corrections">
        {!live ? <p className="ed-help">Corrections are public, dated notes for posts that are already published. Ordinary edits don&rsquo;t need one.</p> : (
          <>
            <label className="ed-field"><span className="ed-field-label">Add a dated public correction</span>
              <span className="ed-help">Appears at the top and bottom of the post right away. Subscribers are not emailed.</span>
              <textarea rows={3} value={correction} onChange={(e) => setCorrection(e.target.value)} data-testid="correction-input"
                placeholder="An earlier version of this post said… It has been corrected to…" />
            </label>
            <button type="button" className="ed-btn primary" disabled={correction.trim().length < 5} data-testid="correction-add" onClick={async () => {
              const r = await addCorrectionAction(p.articleId, correction);
              if (!r.ok) return setMsg(r.error);
              setCorrections([...corrections, { id: `new-${Date.now()}`, body: correction.trim(), createdAt: new Date().toISOString() }]);
              setCorrection("");
            }}>Add correction</button>
          </>
        )}
        {corrections.length > 0 && (
          <ul className="sb-list">
            {corrections.map((c) => (
              <li key={c.id}><strong>{fmt(c.createdAt)}</strong><p>{c.body}</p>
                {!c.id.startsWith("new-") && <button type="button" className="ed-btn ghost danger" onClick={async () => {
                  if (!confirm("Remove this correction from the public post?")) return;
                  const r = await deleteCorrectionAction(p.articleId, c.id); if (r.ok) setCorrections(corrections.filter((x) => x.id !== c.id));
                }}>Remove</button>}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Newsletter">
        {!live ? <p className="ed-help">After the post is published you can email it to subscribers. Publishing never emails anyone by itself.</p>
          : p.issue ? <p>Newsletter: <strong>{p.issue.status.replace("_", " ")}</strong>. <Link href={`/dashboard/newsletter/${p.issue.id}`}>Open</Link></p>
          : <p><Link href={`/dashboard/newsletter/new?article=${p.articleId}`}>Prepare a newsletter for this post →</Link></p>}
      </Section>

      <Section title="Revision history" count={p.revisions.length} testId="sb-history">
        {p.revisions.length === 0 ? <p className="ed-help">Versions are saved automatically as you write.</p> : (
          <ul className="sb-list">
            {p.revisions.map((r) => (
              <li key={r.id} className="sb-rev">
                <span><strong>{REASONS[r.reason] ?? r.reason}</strong> · {fmt(r.createdAt)}</span>
                <span className="ed-help">{r.title || "Untitled"}</span>
                <button type="button" className="ed-btn ghost" onClick={async () => {
                  if (!confirm("Restore this version? Your current draft will be saved in the history first.")) return;
                  await p.flush();
                  const res = await restoreRevisionAction(p.articleId, r.id);
                  if (!res.ok) return setMsg(res.error);
                  try { localStorage.removeItem(`wn-draft-${p.articleId}`); } catch {}
                  window.location.reload();
                }}>Restore</button>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </aside>
  );
}

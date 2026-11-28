"use client";
import { useMemo, useState } from "react";
import type { JSONContent } from "@tiptap/core";
import { Modal } from "./Dialogs";
import { publishAction } from "@/app/dashboard/actions";
import { slugify } from "@/lib/slug";

function warningsFor(doc: JSONContent, description: string) {
  const w: string[] = [];
  let figuresNoAlt = 0, figuresNoImage = 0, text = 0;
  const visit = (n: JSONContent) => {
    if (n.type === "text") text += (n.text ?? "").length;
    if (n.type === "figure") {
      const d = (n.attrs?.data ?? {}) as Record<string, string>;
      if (!d.mediaId) figuresNoImage++; else if (!d.alt?.trim()) figuresNoAlt++;
    }
    n.content?.forEach(visit);
  };
  visit(doc);
  if (!description.trim()) w.push("There's no short description. It's used in lists, search results and social previews.");
  if (figuresNoAlt) w.push(`${figuresNoAlt} figure(s) have no alt text for screen-reader users.`);
  if (figuresNoImage) w.push(`${figuresNoImage} figure(s) have no image and won't show.`);
  if (text < 200) w.push("The post body is very short.");
  return w;
}

export function PublishDialog(p: {
  articleId: string; title: string; slug: string; siteUrl: string; timezone: string; timezoneLabel: string;
  live: boolean; scheduled: boolean; publishedAt: string | null; notifyOnPublish: boolean;
  description: string; doc: JSONContent; issueStatus: string | null;
  onClose: () => void; onDone: (r: { publishedAt: string; slug: string; scheduled: boolean }) => void;
}) {
  const toLocal = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const zoneLocal = (d: Date) => {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: p.timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
    const g = (t: string) => parts.find((x) => x.type === t)?.value ?? "00";
    return `${g("year")}-${g("month")}-${g("day")}T${g("hour")}:${g("minute")}`;
  };
  const [mode, setMode] = useState<"now" | "schedule">(p.scheduled ? "schedule" : "now");
  const [local, setLocal] = useState(p.scheduled && p.publishedAt ? zoneLocal(new Date(p.publishedAt)) : zoneLocal(new Date(Date.now() + 60 * 60 * 1000)));
  const [notify, setNotify] = useState(p.scheduled ? p.notifyOnPublish : false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ publishedAt: string; slug: string; scheduled: boolean } | null>(null);
  const warnings = useMemo(() => warningsFor(p.doc, p.description), [p.doc, p.description]);
  const placeholder = !p.live && !p.scheduled && /^untitled-[a-z0-9]{5}$/.test(p.slug);
  const shownSlug = placeholder ? (slugify(p.title) || p.slug) : p.slug;
  const url = `${p.siteUrl.replace(/\/$/, "")}/article/${shownSlug}`;
  const alreadySent = p.issueStatus && !["draft", "cancelled"].includes(p.issueStatus);
  void toLocal;

  const submit = async () => {
    setBusy(true); setError("");
    const r = await publishAction(p.articleId, p.live ? { mode: "now" } : { mode, local, notify: mode === "schedule" && notify });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    const res = { publishedAt: r.publishedAt, slug: r.slug, scheduled: r.scheduled };
    setDone(res); p.onDone(res);
  };

  const fmt = (iso: string) => new Intl.DateTimeFormat("en-US", { timeZone: p.timezone, dateStyle: "full", timeStyle: "short" }).format(new Date(iso));

  if (done) {
    return (
      <Modal title={done.scheduled ? "Post scheduled" : p.live ? "Public version updated" : "Post published"} onClose={p.onClose} footer={
        <button type="button" className="ed-btn primary" onClick={p.onClose}>Done</button>
      }>
        <div role="status" data-testid="publish-done">
          {done.scheduled ? <p>It will appear on the site on <strong>{fmt(done.publishedAt)}</strong>, even if this tab is closed.</p>
            : <p>It&rsquo;s live at <a href={`/article/${done.slug}`} target="_blank" rel="noopener">{`/article/${done.slug}`}</a>.</p>}
          {!done.scheduled && !p.live && <p>Subscribers have <strong>not</strong> been emailed. When you&rsquo;re ready, <a href={`/dashboard/newsletter/new?article=${p.articleId}`}>prepare the newsletter</a>.</p>}
          {done.scheduled && notify && <p>Subscribers will be emailed when it goes live.</p>}
        </div>
      </Modal>
    );
  }

  return (
    <Modal title={p.live ? "Update the public post?" : "Review before publishing"} onClose={p.onClose} footer={
      <>
        <button type="button" className="ed-btn ghost" onClick={p.onClose}>Cancel</button>
        <button type="button" className="ed-publish" onClick={submit} disabled={busy || !p.title.trim()} data-testid="confirm-publish">
          {busy ? "Working…" : p.live ? "Update post" : mode === "schedule" ? "Schedule post" : "Publish post"}
        </button>
      </>
    }>
      <dl className="review">
        <dt>Title</dt><dd>{p.title || <em className="ed-error">Add a title first</em>}</dd>
        <dt>URL</dt><dd><code>{url}</code>{placeholder && <span className="ed-help">Made from the title. You can change it in Post settings → Permalink.</span>}</dd>
        <dt>Publication time</dt>
        <dd>
          {p.live ? <>Stays {p.publishedAt ? fmt(p.publishedAt) : "unchanged"}. Updating changes the content, not the date.</> : (
            <fieldset className="review-when">
              <legend className="visually-hidden">When to publish</legend>
              <label><input type="radio" name="when" checked={mode === "now"} onChange={() => setMode("now")} /> Now</label>
              <label><input type="radio" name="when" checked={mode === "schedule"} onChange={() => setMode("schedule")} data-testid="schedule-radio" /> Schedule</label>
              {mode === "schedule" && (
                <label className="ed-field"><span className="ed-field-label">Date and time ({p.timezoneLabel})</span>
                  <input type="datetime-local" value={local} onChange={(e) => setLocal(e.target.value)} data-testid="schedule-input" />
                </label>
              )}
            </fieldset>
          )}
        </dd>
        <dt>Subscribers</dt>
        <dd>
          {p.live ? "Will not be emailed. Updates and corrections never send email." :
            alreadySent ? "This post's newsletter has already been sent; it won't be sent again." :
            mode === "now" ? "Will not be emailed now. You can send a newsletter separately after publishing." : (
              <label className="sb-check"><input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} data-testid="notify-check" />
                Email subscribers when it goes live</label>
            )}
          {mode === "schedule" && !p.live && !alreadySent && <p className="ed-help">{notify ? "Subscribers will be emailed once, at the scheduled time." : "No email will be sent."}</p>}
        </dd>
      </dl>
      {warnings.length > 0 && (
        <div className="review-warnings">
          <p className="ed-field-label">Before you publish, consider:</p>
          <ul>{warnings.map((w) => <li key={w}>{w}</li>)}</ul>
        </div>
      )}
      {error && <p className="ed-error" role="alert">{error}</p>}
    </Modal>
  );
}

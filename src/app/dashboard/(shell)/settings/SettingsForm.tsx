"use client";
import { useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import type { JSONContent } from "@tiptap/core";
import { buildExtensions } from "@/editor/extensions";
import { Toolbar } from "@/editor/Toolbar";
import { MediaPicker } from "@/editor/Dialogs";
import { saveSettingsAction } from "../../actions";
import type { SiteSettings } from "@/lib/settings";

export function SettingsForm({ initial, zones }: { initial: SiteSettings; zones: string[] }) {
  const [v, setV] = useState({
    publicationName: initial.publicationName, tagline: initial.tagline, authorName: initial.authorName,
    timezone: initial.timezone, instagramUrl: initial.instagramUrl, contactEmail: initial.contactEmail,
    authorTitle: initial.authorTitle,
  });
  const [photo, setPhoto] = useState<string>(initial.authorPhotoId ?? "");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const bioEditor = useEditor({
    extensions: buildExtensions("Write a few paragraphs about yourself: who you are, what you study or do, and why you started Ananta Stree…"),
    content: initial.authorBio as JSONContent,
    immediatelyRender: false,
    editorProps: { attributes: { class: "ed-prose", "aria-label": "Author bio", "data-testid": "author-bio" } },
  });
  const f = (k: keyof typeof v, label: string, help?: string, area?: boolean) => (
    <label className="ed-field"><span className="ed-field-label">{label}</span>{help && <span className="ed-help">{help}</span>}
      {area ? <textarea rows={3} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
        : <input value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} data-testid={`setting-${k}`} />}
    </label>
  );
  const noop = () => {};
  return (
    <form className="settings" onSubmit={async (e) => {
      e.preventDefault();
      setSaving(true);
      const r = await saveSettingsAction({ ...v, authorPhotoId: photo || null, authorBio: bioEditor?.getJSON() as never });
      setSaving(false);
      setMsg(r.ok ? { ok: true, text: "Settings saved." } : { ok: false, text: r.error });
    }}>
      <section className="dash-card" data-testid="author-card">
        <h2>About the Author</h2>
        <p className="ed-help">Shown at the top of the About page, above &ldquo;About Ananta_Stree&rdquo;. The section appears once you add a bio or a photo. <a href="/about#author" target="_blank" rel="noopener">View the About page ↗</a></p>
        <MediaPicker label="Your photo (a portrait works best)" value={photo} onChange={setPhoto} />
        {f("authorName", "Your name", "Also shown as the author on your posts, unless a post sets its own author.")}
        {f("authorTitle", "Title line under your name", "For example: Founder & Writer · Public health student")}
        <div className="ed-field">
          <span className="ed-field-label">Your bio</span>
          <span className="ed-help">Who you are, your background, and why you write. Use bold, links and paragraphs as you like.</span>
          {bioEditor && (
            <div className="about-editor">
              <Toolbar editor={bioEditor} actions={{ mode: "compose", setMode: noop, onLink: () => {
                const url = window.prompt("Link address (https://…)");
                if (url && /^(https?:|mailto:|\/)/.test(url)) bioEditor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
              }, onImageUpload: noop, onImageLibrary: noop, onComponent: noop, onCite: noop, onDefine: noop, onNote: noop }} />
              <div className="ed-page small"><EditorContent editor={bioEditor} /></div>
            </div>
          )}
        </div>
      </section>
      <section className="dash-card">
        <h2>Site</h2>
        {f("publicationName", "Site name", "Shown in the menu bar, footer, browser tabs and emails.")}
        {f("tagline", "Footer description", "The short line under the name in the footer and in search results.", true)}
        <label className="ed-field"><span className="ed-field-label">Time zone</span>
          <span className="ed-help">Used for scheduling posts and for the dates readers see.</span>
          <select value={v.timezone} onChange={(e) => setV({ ...v, timezone: e.target.value })}>
            {zones.map((z) => <option key={z} value={z}>{z.replace(/_/g, " ")}</option>)}
          </select>
        </label>
      </section>
      <section className="dash-card">
        <h2>Contact</h2>
        {f("instagramUrl", "Instagram link", "Leave empty to hide the Instagram icons.")}
        {f("contactEmail", "Contact email", "Shown as the email icon in the menu and footer, and on the privacy page. Leave empty to hide.")}
      </section>
      <div className="settings-save">
        <button className="ed-publish" type="submit" disabled={saving} data-testid="save-settings">{saving ? "Saving…" : "Save settings"}</button>
        {msg && <span className={msg.ok ? "ed-ok" : "ed-error"} role="status">{msg.text}</span>}
      </div>
    </form>
  );
}

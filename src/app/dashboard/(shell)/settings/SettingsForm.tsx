"use client";
import { useState } from "react";
import { saveSettingsAction } from "../../actions";
import type { SiteSettings } from "@/lib/settings";

export function SettingsForm({ initial, zones }: { initial: SiteSettings; zones: string[] }) {
  const [v, setV] = useState({
    publicationName: initial.publicationName, tagline: initial.tagline, authorName: initial.authorName,
    timezone: initial.timezone, instagramUrl: initial.instagramUrl, contactEmail: initial.contactEmail,
  });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const f = (k: keyof typeof v, label: string, help?: string, area?: boolean) => (
    <label className="ed-field"><span className="ed-field-label">{label}</span>{help && <span className="ed-help">{help}</span>}
      {area ? <textarea rows={3} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
        : <input value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />}
    </label>
  );
  return (
    <form className="settings" onSubmit={async (e) => {
      e.preventDefault();
      const r = await saveSettingsAction(v);
      setMsg(r.ok ? { ok: true, text: "Settings saved." } : { ok: false, text: r.error });
    }}>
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
        <h2>Author &amp; contact</h2>
        {f("authorName", "Default author name", "Shown on posts unless a post sets its own author.")}
        {f("instagramUrl", "Instagram link", "Leave empty to hide the Instagram icons.")}
        {f("contactEmail", "Contact email", "Shown as the email icon in the menu and footer, and on the privacy page. Leave empty to hide.")}
      </section>
      <div className="settings-save">
        <button className="ed-publish" type="submit">Save settings</button>
        {msg && <span className={msg.ok ? "ed-ok" : "ed-error"} role="status">{msg.text}</span>}
      </div>
    </form>
  );
}

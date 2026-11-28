"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ComponentSpec, Field } from "@/lib/content/components";

/** Accessible modal built on the native <dialog> element (focus trapping and Esc for free). */
export function Modal({ title, onClose, children, footer, wide }: {
  title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => { if (d?.open) d.close(); };
  }, []);
  return (
    <dialog ref={ref} className={`ed-modal ${wide ? "wide" : ""}`} onCancel={(e) => { e.preventDefault(); onClose(); }} aria-labelledby="ed-modal-title">
      <div className="ed-modal-head">
        <h2 id="ed-modal-title">{title}</h2>
        <button type="button" className="ed-icon-btn" onClick={onClose} aria-label="Close">✕</button>
      </div>
      <div className="ed-modal-body">{children}</div>
      {footer && <div className="ed-modal-foot">{footer}</div>}
    </dialog>
  );
}

export type MediaItem = { id: string; width: number; height: number; originalName: string };

// Vercel rejects request bodies over 4.5 MB (error 413), so large photos are shrunk in the browser first.
const UPLOAD_LIMIT = 4 * 1024 * 1024;

async function shrinkForUpload(file: File): Promise<File> {
  if (file.size <= UPLOAD_LIMIT) return file;
  if (!/^image\/(jpeg|png|webp|avif|heic|heif)$/i.test(file.type)) {
    throw new Error("That image is over 4 MB. Please use a smaller file (GIF and SVG files can't be shrunk automatically).");
  }
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }); }
  catch { throw new Error("That image is over 4 MB and this browser couldn't shrink it. Please resize it and try again."); }
  try {
    for (const [maxSide, quality] of [[3200, 0.9], [2800, 0.85], [2400, 0.82], [2000, 0.8], [1600, 0.78]] as const) {
      const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
      const w = Math.round(bitmap.width * scale), h = Math.round(bitmap.height * scale);
      const canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) break;
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); // JPEG has no transparency
      ctx.drawImage(bitmap, 0, 0, w, h);
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", quality));
      if (blob && blob.size <= UPLOAD_LIMIT) {
        const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
        return new File([blob], name, { type: "image/jpeg" });
      }
    }
  } finally { bitmap.close(); }
  throw new Error("That image is too large to upload even after shrinking. Please resize it and try again.");
}

export async function uploadImage(file: File): Promise<MediaItem> {
  const ready = await shrinkForUpload(file);
  const fd = new FormData();
  fd.append("file", ready);
  const res = await fetch("/api/admin/media", { method: "POST", body: fd });
  const body = await res.json().catch(() => ({}));
  if (res.status === 413) throw new Error("That image is too large to upload. Please use one under 4 MB.");
  if (!res.ok) throw new Error(body.error ?? `Upload failed (${res.status}). Your post is safe; try again.`);
  return body as MediaItem;
}

export function MediaPicker({ value, onChange, label }: { value: string; onChange: (id: string) => void; label: string }) {
  const [library, setLibrary] = useState<MediaItem[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const openLibrary = async () => {
    setError("");
    try {
      const res = await fetch("/api/admin/media");
      if (!res.ok) throw new Error("Couldn't load the image library.");
      setLibrary((await res.json()).items);
    } catch (e) { setError((e as Error).message); }
  };
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true); setError("");
    try { const m = await uploadImage(f); onChange(m.id); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); if (inputRef.current) inputRef.current.value = ""; }
  };
  return (
    <div className="ed-media-picker">
      <span className="ed-field-label">{label}</span>
      {value ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/media/${value}/preview.webp`} alt="" className="ed-media-preview" />
      ) : <div className="ed-figure-empty">No image</div>}
      <div className="ed-row">
        <label className="ed-btn">
          {busy ? "Uploading…" : "Upload from computer"}
          <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/svg+xml" hidden onChange={(e) => onFile(e.target.files?.[0])} disabled={busy} data-testid="media-upload" />
        </label>
        <button type="button" className="ed-btn" onClick={openLibrary}>Choose from library</button>
        {value && <button type="button" className="ed-btn ghost" onClick={() => onChange("")}>Remove</button>}
      </div>
      {error && <p className="ed-error" role="alert">{error}</p>}
      {library && (
        <div className="ed-library" role="listbox" aria-label="Uploaded images">
          {library.length === 0 && <p>No images uploaded yet.</p>}
          {library.map((m) => (
            <button type="button" key={m.id} role="option" aria-selected={m.id === value} className={m.id === value ? "selected" : ""}
              onClick={() => { onChange(m.id); setLibrary(null); }} title={m.originalName}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/media/${m.id}/preview.webp`} alt={m.originalName} loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function FieldInput({ field, value, onChange }: { field: Field; value: unknown; onChange: (v: unknown) => void }) {
  const id = `f-${field.name}`;
  const help = "help" in field && field.help ? <span className="ed-help">{field.help}</span> : null;
  switch (field.type) {
    case "media":
      return <MediaPicker label={field.label} value={String(value ?? "")} onChange={onChange} />;
    case "textarea":
      return <label className="ed-field" htmlFor={id}><span className="ed-field-label">{field.label}{field.required && " *"}</span>{help}
        <textarea id={id} rows={3} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} placeholder={field.placeholder} /></label>;
    case "select":
      return <label className="ed-field" htmlFor={id}><span className="ed-field-label">{field.label}</span>{help}
        <select id={id} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)}>
          {field.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select></label>;
    case "number":
      return <label className="ed-field" htmlFor={id}><span className="ed-field-label">{field.label}</span>{help}
        <input id={id} type="number" min={field.min} max={field.max} value={value === undefined || value === null ? "" : String(value)}
          onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))} /></label>;
    case "rows": {
      const rows = (Array.isArray(value) ? value : []) as Record<string, unknown>[];
      const set = (i: number, k: string, v: unknown) => onChange(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
      return (
        <fieldset className="ed-rows">
          <legend>{field.label}</legend>{help}
          {rows.map((r, i) => (
            <div className="ed-row-item" key={i}>
              <div className="ed-row-fields">
                {field.fields.map((sub) => (
                  <FieldInput key={sub.name} field={{ ...sub, name: `${field.name}-${i}-${sub.name}` } as Field} value={r[sub.name]} onChange={(v) => set(i, sub.name, v)} />
                ))}
              </div>
              <div className="ed-row-tools">
                <button type="button" className="ed-btn ghost" disabled={i === 0} onClick={() => { const c = [...rows]; [c[i - 1], c[i]] = [c[i], c[i - 1]]; onChange(c); }}>Move up</button>
                <button type="button" className="ed-btn ghost" onClick={() => onChange(rows.filter((_, j) => j !== i))}>Remove</button>
              </div>
            </div>
          ))}
          <button type="button" className="ed-btn" onClick={() => onChange([...rows, Object.fromEntries(field.fields.map((f) => [f.name, ""]))])}>+ {field.addLabel}</button>
        </fieldset>
      );
    }
    default:
      return <label className="ed-field" htmlFor={id}><span className="ed-field-label">{field.label}{"required" in field && field.required && " *"}</span>{help}
        <input id={id} type={field.type === "url" ? "url" : "text"} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} placeholder={"placeholder" in field ? field.placeholder : undefined} /></label>;
  }
}

export function ComponentDialog({ spec, initial, onSave, onClose }: {
  spec: ComponentSpec; initial: Record<string, unknown>; onSave: (data: Record<string, unknown>) => void; onClose: () => void;
}) {
  const [data, setData] = useState<Record<string, unknown>>({ ...spec.defaults, ...initial });
  const missing = spec.fields.filter((f) => "required" in f && f.required && !data[f.name]);
  return (
    <Modal title={spec.label} onClose={onClose} wide footer={
      <>
        {missing.length > 0 && <span className="ed-help">Still needed: {missing.map((f) => f.label).join(", ")}</span>}
        <button type="button" className="ed-btn ghost" onClick={onClose}>Cancel</button>
        <button type="button" className="ed-btn primary" onClick={() => onSave(data)}>Save</button>
      </>
    }>
      <p className="ed-help">{spec.description}</p>
      <div className="ed-form">
        {spec.fields.map((f) => (
          <FieldInput key={f.name} field={f} value={data[f.name]} onChange={(v) => setData((d) => ({ ...d, [f.name]: v }))} />
        ))}
      </div>
      {spec.type === "figure" && typeof data.mediaId === "string" && data.mediaId && (
        <div className="ed-crop-preview">
          <span className="ed-field-label">Crop preview</span>
          <div className="ed-crop-pair">
            {(["Desktop", "Phone"] as const).map((label) => (
              <div key={label} style={{ width: label === "Desktop" ? 320 : 180 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/media/${data.mediaId}/preview.webp`} alt="" style={data.aspect !== "original" ? {
                  aspectRatio: String(data.aspect), objectFit: data.fit === "cover" ? "cover" : "contain",
                  objectPosition: `${data.focalX ?? 50}% ${data.focalY ?? 50}%`, width: "100%", background: "#fffdf8",
                } : { width: "100%" }} />
                <span className="ed-help">{label}</span>
              </div>
            ))}
          </div>
          {data.fit === "cover" && <p className="ed-help">If cropping would cut off a label or axis, choose &ldquo;Show the full image&rdquo;.</p>}
        </div>
      )}
    </Modal>
  );
}

export type CiteAttrs = { citeId: string; title: string; url: string; detail: string; sourceKind: string };

export function CiteDialog({ initial, existing, onSave, onRemove, onClose }: {
  initial: Partial<CiteAttrs>; existing: CiteAttrs[]; onSave: (a: CiteAttrs) => void; onRemove?: () => void; onClose: () => void;
}) {
  const [a, setA] = useState<CiteAttrs>({ citeId: "", title: "", url: "", detail: "", sourceKind: "paper", ...initial } as CiteAttrs);
  const [err, setErr] = useState("");
  const reuse = existing.filter((e, i, arr) => arr.findIndex((x) => x.citeId === e.citeId) === i && e.citeId !== a.citeId);
  const save = () => {
    if (!a.title.trim()) return setErr("Give the source a title.");
    if (a.url && !/^https?:\/\//i.test(a.url)) return setErr("Links must start with http:// or https://");
    onSave({ ...a, citeId: a.citeId || `src-${Math.random().toString(36).slice(2, 9)}` });
  };
  return (
    <Modal title={initial.citeId ? "Edit source" : "Link a claim to a source"} onClose={onClose} footer={
      <>
        {onRemove && <button type="button" className="ed-btn ghost danger" onClick={onRemove}>Remove citation</button>}
        <button type="button" className="ed-btn ghost" onClick={onClose}>Cancel</button>
        <button type="button" className="ed-btn primary" onClick={save}>Save source</button>
      </>
    }>
      {reuse.length > 0 && !initial.citeId && (
        <label className="ed-field"><span className="ed-field-label">Cite a source you already used</span>
          <select value="" onChange={(e) => { const s = reuse.find((x) => x.citeId === e.target.value); if (s) onSave(s); }}>
            <option value="">Choose…</option>
            {reuse.map((s) => <option key={s.citeId} value={s.citeId}>{s.title}</option>)}
          </select>
        </label>
      )}
      <div className="ed-form">
        <label className="ed-field"><span className="ed-field-label">Title *</span><input value={a.title} onChange={(e) => setA({ ...a, title: e.target.value })} placeholder="Author, Title, Journal (Year)" /></label>
        <label className="ed-field"><span className="ed-field-label">Link</span><input type="url" value={a.url} onChange={(e) => setA({ ...a, url: e.target.value })} placeholder="https://doi.org/…" /></label>
        <label className="ed-field"><span className="ed-field-label">Specific part (optional)</span><input value={a.detail} onChange={(e) => setA({ ...a, detail: e.target.value })} placeholder="Figure 2, p. 14, Section 3…" /></label>
        <label className="ed-field"><span className="ed-field-label">Type</span>
          <select value={a.sourceKind} onChange={(e) => setA({ ...a, sourceKind: e.target.value })}>
            <option value="paper">Paper</option><option value="figure">Figure</option><option value="record">Public record</option>
            <option value="book">Book</option><option value="web">Web page</option><option value="data">Dataset</option>
          </select>
        </label>
      </div>
      {err && <p className="ed-error" role="alert">{err}</p>}
    </Modal>
  );
}

export function TextPrompt({ title, label, initial = "", multiline, onSave, onClose, onRemove, help, saveLabel = "Save" }: {
  title: string; label: string; initial?: string; multiline?: boolean; help?: string; saveLabel?: string;
  onSave: (v: string) => void; onClose: () => void; onRemove?: () => void;
}) {
  const [v, setV] = useState(initial);
  return (
    <Modal title={title} onClose={onClose} footer={
      <>
        {onRemove && <button type="button" className="ed-btn ghost danger" onClick={onRemove}>Remove</button>}
        <button type="button" className="ed-btn ghost" onClick={onClose}>Cancel</button>
        <button type="button" className="ed-btn primary" onClick={() => onSave(v)} disabled={!v.trim()}>{saveLabel}</button>
      </>
    }>
      <label className="ed-field"><span className="ed-field-label">{label}</span>
        {help && <span className="ed-help">{help}</span>}
        {multiline ? <textarea rows={4} value={v} onChange={(e) => setV(e.target.value)} autoFocus />
          : <input value={v} onChange={(e) => setV(e.target.value)} autoFocus onKeyDown={(e) => { if (e.key === "Enter" && v.trim()) { e.preventDefault(); onSave(v); } }} />}
      </label>
    </Modal>
  );
}

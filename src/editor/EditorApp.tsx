"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import type { JSONContent } from "@tiptap/core";
import { buildExtensions } from "./extensions";
import { Toolbar } from "./Toolbar";
import { Icon } from "./icons";
import { CiteDialog, ComponentDialog, TextPrompt, uploadImage, type CiteAttrs } from "./Dialogs";
import { Sidebar, type SidebarProps } from "./Sidebar";
import { PublishDialog } from "./PublishDialog";
import { COMPONENT_MAP } from "@/lib/content/components";

export type EditorArticle = {
  id: string; title: string; description: string; slug: string; content: JSONContent; kind: string; layout: string;
  category: string; authorName: string;
  featuredMediaId: string | null; relatedArticleId: string | null; version: number; updatedAt: string;
  status: string; publishedAt: string | null; publishedSlug: string | null; publicUpdatedAt: string | null; notifyOnPublish: boolean;
};

export type EditorProps = Omit<SidebarProps, "state" | "set" | "editor" | "notes" | "onFocusNote" | "onRemoveNote" | "onSlugSave" | "status" | "onStatusChange" | "flush" | "figureMedia" | "slug"> & {
  article: EditorArticle;
};

type SaveState = "saved" | "dirty" | "saving" | "offline" | "error" | "conflict";
type DialogState =
  | { kind: "component"; mode: "insert" | "edit"; type: string; pos?: number; data: Record<string, unknown> }
  | { kind: "cite"; pos?: number; data: Partial<CiteAttrs> }
  | { kind: "link"; initial: string }
  | { kind: "define"; initial: string; editing: boolean }
  | { kind: "note"; initial: string; editing: boolean }
  | { kind: "publish" }
  | null;

export type WorkingState = {
  title: string; description: string; kind: string; layout: string; category: string; authorName: string;
  featuredMediaId: string | null; relatedArticleId: string | null; topicIds: string[];
};

export type NoteInfo = { noteId: string; passage: string; note: string };

const LS = (id: string) => `wn-draft-${id}`;

function collectFromDoc(json: JSONContent) {
  const notes = new Map<string, NoteInfo>();
  const cites: CiteAttrs[] = [];
  const figures: string[] = [];
  const visit = (n: JSONContent) => {
    for (const m of n.marks ?? []) if (m.type === "privateNote") {
      const id = String(m.attrs?.noteId ?? "");
      const prev = notes.get(id);
      if (prev) prev.passage += n.text ?? ""; else notes.set(id, { noteId: id, passage: n.text ?? "", note: String(m.attrs?.note ?? "") });
    }
    if (n.type === "cite") cites.push(n.attrs as CiteAttrs);
    if (n.type === "figure") { const id = (n.attrs?.data as Record<string, string>)?.mediaId; if (id) figures.push(id); }
    n.content?.forEach(visit);
  };
  visit(json);
  return { notes: [...notes.values()], cites, figures };
}

export function EditorApp(props: EditorProps) {
  const a = props.article;
  const [title, setTitle] = useState(a.title);
  const [work, setWork] = useState<WorkingState>({
    title: a.title, description: a.description, kind: a.kind, layout: a.layout, category: a.category, authorName: a.authorName,
    featuredMediaId: a.featuredMediaId, relatedArticleId: a.relatedArticleId, topicIds: props.selectedTopicIds,
  });
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [saveError, setSaveError] = useState("");
  const [lastSaved, setLastSaved] = useState<Date>(new Date(a.updatedAt));
  const [mode, setMode] = useState<"compose" | "html">("compose");
  const [html, setHtml] = useState("");
  const [dialog, setDialog] = useState<DialogState>(null);
  const [sidebar, setSidebar] = useState(true);
  const [recovery, setRecovery] = useState<{ title: string; description: string; content: JSONContent; savedAt: number } | null>(null);
  const [docInfo, setDocInfo] = useState(() => collectFromDoc(a.content));
  const [status, setStatus] = useState({ status: a.status, publishedAt: a.publishedAt, publishedSlug: a.publishedSlug, dirtySincePublish: false });
  const [uploadErr, setUploadErr] = useState("");
  const [slug, setSlug] = useState(a.slug);

  const version = useRef(a.version);
  const workRef = useRef(work);
  const titleRef = useRef(title);
  const saving = useRef(false);
  const pending = useRef(false);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryDelay = useRef(2000);
  const editorRef = useRef<Editor | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const insertPos = useRef<number | null>(null);
  workRef.current = work; titleRef.current = title;

  const backup = useCallback(() => {
    const ed = editorRef.current; if (!ed) return;
    try {
      localStorage.setItem(LS(a.id), JSON.stringify({ title: titleRef.current, description: workRef.current.description, content: ed.getJSON(), savedAt: Date.now() }));
    } catch { /* storage full or unavailable */ }
  }, [a.id]);

  const save = useCallback(async (reason: "autosave" | "manual" = "autosave"): Promise<boolean> => {
    const ed = editorRef.current; if (!ed) return false;
    if (saving.current) { pending.current = true; return false; }
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    saving.current = true; dirty.current = false; setSaveState("saving");
    const w = workRef.current;
    const patch = {
      title: titleRef.current, description: w.description, content: ed.getJSON(), kind: w.kind, layout: w.layout,
      category: w.category, authorName: w.authorName,
      featuredMediaId: w.featuredMediaId, relatedArticleId: w.relatedArticleId, topicIds: w.topicIds,
    };
    let ok = false;
    try {
      const res = await fetch(`/api/admin/articles/${a.id}`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ version: version.current, patch, reason }),
      });
      if (res.status === 409) { setSaveState("conflict"); dirty.current = true; return false; }
      if (res.status === 401) { setSaveState("error"); setSaveError("You've been signed out. Your changes are kept on this device; sign in again in another tab, then come back."); dirty.current = true; return false; }
      const body = await res.json().catch(() => ({}));
      if (!res.ok) { setSaveState("error"); setSaveError(body.error ?? "Couldn't save."); dirty.current = true; return false; }
      version.current = body.version;
      setLastSaved(new Date());
      setSaveError("");
      retryDelay.current = 2000;
      if (!dirty.current) { try { localStorage.removeItem(LS(a.id)); } catch {} }
      if (status.status === "published") setStatus((s) => ({ ...s, dirtySincePublish: true }));
      setSaveState(dirty.current ? "dirty" : "saved");
      ok = true;
    } catch {
      dirty.current = true;
      setSaveState("offline");
      const d = retryDelay.current; retryDelay.current = Math.min(30000, d * 2);
      timer.current = setTimeout(() => save(), d);
    } finally {
      saving.current = false;
      if (pending.current) { pending.current = false; if (ok) void save(); }
    }
    return ok;
  }, [a.id, status.status]);

  const markDirty = useCallback(() => {
    dirty.current = true;
    setSaveState((s) => (s === "conflict" ? s : "dirty"));
    backup();
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), 1200);
  }, [backup, save]);

  const editor = useEditor({
    extensions: buildExtensions(),
    content: a.content,
    immediatelyRender: false,
    editorProps: { attributes: { class: "ed-prose", "aria-label": "Post body", "data-testid": "editor-body" } },
    onUpdate: ({ editor: ed }) => { markDirty(); setDocInfo(collectFromDoc(ed.getJSON())); },
  });
  editorRef.current = editor;

  // Offer to recover changes that never reached the server (closed tab, lost connection, crash).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(LS(a.id));
      if (!raw) return;
      const b = JSON.parse(raw);
      const differs = JSON.stringify(b.content) !== JSON.stringify(a.content) || b.title !== a.title;
      if (b.savedAt > Date.parse(a.updatedAt) && differs) setRecovery(b); else localStorage.removeItem(LS(a.id));
    } catch { /* ignore */ }
  }, [a.id, a.content, a.title, a.updatedAt]);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => { if (dirty.current || saving.current) { backup(); e.preventDefault(); } };
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); void save("manual"); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && editorRef.current?.isFocused) { e.preventDefault(); openLink(); }
    };
    const onOnline = () => { if (dirty.current) void save(); };
    const onEdit = (e: Event) => {
      const d = (e as CustomEvent).detail as { kind: "component" | "cite"; type: string; pos: number; data: Record<string, unknown> };
      if (d.kind === "cite") setDialog({ kind: "cite", pos: d.pos, data: d.data as Partial<CiteAttrs> });
      else setDialog({ kind: "component", mode: "edit", type: d.type, pos: d.pos, data: d.data });
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    window.addEventListener("keydown", onKey);
    window.addEventListener("online", onOnline);
    window.addEventListener("wn:edit-node", onEdit);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload); window.removeEventListener("keydown", onKey);
      window.removeEventListener("online", onOnline); window.removeEventListener("wn:edit-node", onEdit);
    };
  });

  const set = useCallback((patch: Partial<WorkingState>) => {
    setWork((w) => { const n = { ...w, ...patch }; workRef.current = n; return n; });
    markDirty();
  }, [markDirty]);

  const flush = useCallback(async () => {
    if (mode === "html" && editorRef.current) editorRef.current.commands.setContent(html, { emitUpdate: true });
    if (dirty.current || saveState !== "saved") return save("manual");
    return true;
  }, [html, mode, save, saveState]);

  /* ---------------- Toolbar actions ---------------- */
  function openLink() {
    const ed = editorRef.current; if (!ed) return;
    setDialog({ kind: "link", initial: ed.getAttributes("link").href ?? "" });
  }
  const switchMode = (m: "compose" | "html") => {
    const ed = editorRef.current; if (!ed || m === mode) return;
    if (m === "html") setHtml(ed.getHTML().replace(/<\/(p|h2|h3|h4|li|blockquote|ul|ol|table|tr|div|figure)>/g, "</$1>\n"));
    else ed.commands.setContent(html, { emitUpdate: true });
    setMode(m);
  };
  const htmlTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onHtmlChange = (v: string) => {
    setHtml(v);
    if (htmlTimer.current) clearTimeout(htmlTimer.current);
    htmlTimer.current = setTimeout(() => editorRef.current?.commands.setContent(v, { emitUpdate: true }), 1500);
  };

  const startImageUpload = () => { insertPos.current = editorRef.current?.state.selection.to ?? null; fileInput.current?.click(); };
  const onImageFile = async (f: File | undefined) => {
    if (!f) return;
    setUploadErr("");
    try {
      const m = await uploadImage(f);
      setDialog({ kind: "component", mode: "insert", type: "figure", pos: insertPos.current ?? undefined, data: { mediaId: m.id } });
    } catch (e) { setUploadErr((e as Error).message); }
    finally { if (fileInput.current) fileInput.current.value = ""; }
  };

  const actions = {
    mode, setMode: switchMode, onLink: openLink,
    onImageUpload: startImageUpload,
    onImageLibrary: () => setDialog({ kind: "component", mode: "insert", type: "figure", pos: editorRef.current?.state.selection.to, data: {} }),
    onComponent: (type: string) => setDialog({ kind: "component", mode: "insert", type, pos: editorRef.current?.state.selection.to, data: {} }),
    onCite: () => setDialog({ kind: "cite", data: {} }),
    onDefine: () => { const ed = editorRef.current!; const active = ed.isActive("definition"); setDialog({ kind: "define", initial: active ? ed.getAttributes("definition").definition ?? "" : "", editing: active }); },
    onNote: () => { const ed = editorRef.current!; const active = ed.isActive("privateNote"); setDialog({ kind: "note", initial: active ? ed.getAttributes("privateNote").note ?? "" : "", editing: active }); },
  };

  /* ---------------- Notes helpers ---------------- */
  const findNoteRange = (noteId: string) => {
    const ed = editorRef.current!; let from = -1, to = -1;
    ed.state.doc.descendants((node, pos) => {
      if (node.marks.some((m) => m.type.name === "privateNote" && m.attrs.noteId === noteId)) {
        if (from < 0) from = pos; to = pos + node.nodeSize;
      }
    });
    return from < 0 ? null : { from, to };
  };
  const focusNote = (noteId: string) => { const r = findNoteRange(noteId); if (r) editorRef.current!.chain().focus().setTextSelection(r).scrollIntoView().run(); };
  const removeNote = (noteId: string) => {
    const r = findNoteRange(noteId); if (!r) return;
    editorRef.current!.chain().focus().setTextSelection(r).unsetMark("privateNote").run();
  };

  const saveLabel = useMemo(() => {
    switch (saveState) {
      case "saving": return "Saving…";
      case "dirty": return "Unsaved changes";
      case "offline": return "Offline: changes kept on this device, retrying…";
      case "error": return saveError || "Couldn't save";
      case "conflict": return "Changed in another tab: reload to continue";
      default: return `Saved ${lastSaved.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
    }
  }, [saveState, saveError, lastSaved]);

  const isLive = status.status === "published" && status.publishedAt && new Date(status.publishedAt) <= new Date();
  const isScheduled = status.status === "published" && status.publishedAt && new Date(status.publishedAt) > new Date();

  if (!editor) return <div className="ed-loading" role="status">Loading editor…</div>;

  return (
    <div className={`ed-app ${sidebar ? "with-sidebar" : ""}`}>
      <header className="ed-top">
        <Link href="/dashboard" className="ed-icon-btn" aria-label="Back to posts" onClick={() => { if (dirty.current) void save(); }}><Icon name="back" /></Link>
        <input className="ed-title" aria-label="Title" placeholder="Title" value={title} data-testid="title-input"
          onChange={(e) => { setTitle(e.target.value); titleRef.current = e.target.value; markDirty(); }} />
        <span className={`ed-save-state s-${saveState}`} role="status" aria-live="polite" data-testid="save-state">{saveLabel}</span>
        {saveState === "conflict" && <button className="ed-btn" onClick={() => window.location.reload()}>Reload</button>}
        <span className={`ed-status-chip ${isLive ? "live" : isScheduled ? "scheduled" : "draft"}`} data-testid="status-chip">
          {isLive ? "Published" : isScheduled ? "Scheduled" : "Draft"}
        </span>
        <button type="button" className="ed-icon-btn" aria-label="Preview" title="Preview desktop and mobile" data-testid="preview-btn"
          onClick={async () => { await flush(); window.open(`/dashboard/posts/${a.id}/preview`, "_blank", "noopener"); }}>
          <Icon name="eye" />
        </button>
        <button type="button" className="ed-publish" data-testid="publish-btn" onClick={async () => { await flush(); setDialog({ kind: "publish" }); }}>
          {isLive ? "Update" : isScheduled ? "Reschedule" : "Publish"}
        </button>
        <button type="button" className={`ed-icon-btn ${sidebar ? "active" : ""}`} aria-label="Post settings" aria-expanded={sidebar} onClick={() => setSidebar((s) => !s)}>
          <Icon name="gear" />
        </button>
      </header>

      <Toolbar editor={editor} actions={actions} />
      <input ref={fileInput} type="file" accept="image/*" hidden onChange={(e) => onImageFile(e.target.files?.[0])} data-testid="image-file-input" />

      {recovery && (
        <div className="ed-banner" role="alert">
          Unsaved changes from {new Date(recovery.savedAt).toLocaleString()} were found on this device.
          <button className="ed-btn" onClick={() => {
            editor.commands.setContent(recovery.content, { emitUpdate: true }); setTitle(recovery.title); titleRef.current = recovery.title;
            set({ description: recovery.description }); setRecovery(null);
          }}>Restore them</button>
          <button className="ed-btn ghost" onClick={() => { localStorage.removeItem(LS(a.id)); setRecovery(null); }}>Discard</button>
        </div>
      )}
      {uploadErr && <div className="ed-banner error" role="alert">{uploadErr} <button className="ed-btn ghost" onClick={() => setUploadErr("")}>Dismiss</button></div>}

      <div className="ed-body">
        <main className="ed-canvas">
          <div className="ed-page">
            {mode === "compose" ? <EditorContent editor={editor} /> : (
              <textarea className="ed-html" aria-label="HTML source" value={html} onChange={(e) => onHtmlChange(e.target.value)} spellCheck={false} />
            )}
          </div>
        </main>
        {sidebar && (
          <Sidebar
            {...props}
            slug={slug}
            editor={editor}
            state={work}
            set={set}
            notes={docInfo.notes}
            figureMedia={[...new Set(docInfo.figures)]}
            onFocusNote={focusNote}
            onRemoveNote={removeNote}
            status={status}
            onStatusChange={(s) => setStatus((x) => ({ ...x, ...s }))}
            flush={flush}
            onSlugSave={async (slug) => {
              await flush();
              const res = await fetch(`/api/admin/articles/${a.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ version: version.current, patch: { slug } }) });
              const body = await res.json().catch(() => ({}));
              if (!res.ok) return body.error ?? (res.status === 409 ? "Changed in another tab; reload." : "Couldn't save the URL.");
              version.current = body.version; setLastSaved(new Date()); setSlug(slug);
              return null;
            }}
          />
        )}
      </div>

      {dialog?.kind === "component" && COMPONENT_MAP[dialog.type] && (
        <ComponentDialog spec={COMPONENT_MAP[dialog.type]} initial={dialog.data} onClose={() => setDialog(null)} onSave={(data) => {
          const ed = editor;
          if (dialog.mode === "edit" && dialog.pos !== undefined) {
            ed.chain().focus().command(({ tr }) => { tr.setNodeMarkup(dialog.pos!, undefined, { data }); return true; }).run();
          } else {
            const chain = ed.chain().focus();
            if (dialog.pos !== undefined) chain.setTextSelection(Math.min(dialog.pos, ed.state.doc.content.size));
            chain.insertComponent(dialog.type, data).run();
          }
          setDialog(null);
        }} />
      )}
      {dialog?.kind === "cite" && (
        <CiteDialog initial={dialog.data} existing={docInfo.cites} onClose={() => setDialog(null)}
          onRemove={dialog.pos !== undefined ? () => { editor.chain().focus().command(({ tr }) => { tr.delete(dialog.pos!, dialog.pos! + 1); return true; }).run(); setDialog(null); } : undefined}
          onSave={(attrs) => {
            if (dialog.pos !== undefined) {
              const old = (editor.state.doc.nodeAt(dialog.pos)?.attrs.citeId as string) ?? "";
              // Update every reference to the same source so numbering stays consistent.
              editor.chain().focus().command(({ tr }) => {
                tr.doc.descendants((node, pos) => { if (node.type.name === "cite" && (pos === dialog.pos || (old && node.attrs.citeId === old))) tr.setNodeMarkup(pos, undefined, attrs); });
                return true;
              }).run();
            } else {
              const to = editor.state.selection.to;
              editor.chain().focus().setTextSelection(to).insertCite(attrs as unknown as Record<string, string>).run();
            }
            setDialog(null);
          }} />
      )}
      {dialog?.kind === "link" && (
        <TextPrompt title="Link" label="Web address" initial={dialog.initial} help="Starts with https://, mailto:, or / for a page on this site."
          onClose={() => setDialog(null)}
          onRemove={dialog.initial ? () => { editor.chain().focus().extendMarkRange("link").unsetLink().run(); setDialog(null); } : undefined}
          onSave={(v) => {
            const url = v.trim();
            if (!/^(https?:\/\/|mailto:|\/|#)/i.test(url)) { setUploadErr("Links must start with https://, mailto:, / or #."); setDialog(null); return; }
            if (editor.state.selection.empty && !editor.isActive("link")) editor.chain().focus().insertContent({ type: "text", text: url, marks: [{ type: "link", attrs: { href: url } }] }).run();
            else editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
            setDialog(null);
          }} />
      )}
      {dialog?.kind === "define" && (
        <TextPrompt title="Define a term" label="Plain-language definition" multiline initial={dialog.initial}
          help="Readers can tap the term to see this definition where they first need it."
          onClose={() => setDialog(null)}
          onRemove={dialog.editing ? () => { editor.chain().focus().extendMarkRange("definition").unsetDefinition().run(); setDialog(null); } : undefined}
          onSave={(v) => { (dialog.editing ? editor.chain().focus().extendMarkRange("definition") : editor.chain().focus()).setDefinition(v.trim()).run(); setDialog(null); }} />
      )}
      {dialog?.kind === "note" && (
        <TextPrompt title="Private note" label="Note to yourself" multiline initial={dialog.initial} saveLabel="Save note"
          help="Only you can see this. It is removed from everything public: the post page, search, feeds, email and previews."
          onClose={() => setDialog(null)}
          onRemove={dialog.editing ? () => { editor.chain().focus().extendMarkRange("privateNote").unsetPrivateNote().run(); setDialog(null); } : undefined}
          onSave={(v) => {
            if (dialog.editing) {
              const id = editor.getAttributes("privateNote").noteId;
              editor.chain().focus().extendMarkRange("privateNote").setPrivateNote(id, v.trim()).run();
            } else editor.chain().focus().setPrivateNote(`n-${Math.random().toString(36).slice(2, 9)}`, v.trim()).run();
            setDialog(null);
          }} />
      )}
      {dialog?.kind === "publish" && (
        <PublishDialog
          articleId={a.id} title={title} slug={slug} siteUrl={props.siteUrl} timezone={props.timezone} timezoneLabel={props.timezoneLabel}
          live={!!isLive} scheduled={!!isScheduled} publishedAt={status.publishedAt} notifyOnPublish={a.notifyOnPublish}
          description={work.description} doc={editor.getJSON()} issueStatus={props.issue?.status ?? null}
          onClose={() => setDialog(null)}
          onDone={(r) => { setStatus({ status: "published", publishedAt: r.publishedAt, publishedSlug: r.slug, dirtySincePublish: false }); }}
        />
      )}
    </div>
  );
}

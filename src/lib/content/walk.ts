import type { Doc, Node } from "./types";

export function walk(node: Node, fn: (n: Node) => void) {
  fn(node);
  for (const c of node.content ?? []) walk(c, fn);
}

/** Remove every private editorial note. The result is safe to publish. */
export function stripPrivate(doc: Doc): Doc {
  const clean = (n: Node): Node | null => {
    if (n.type === "privateNoteBlock") return null;
    const out: Node = { ...n };
    if (n.marks) {
      const marks = n.marks.filter((m) => m.type !== "privateNote");
      if (marks.length) out.marks = marks; else delete out.marks;
    }
    if (n.content) out.content = n.content.map(clean).filter((x): x is Node => x !== null);
    return out;
  };
  return clean(doc as Node) as Doc;
}

const str = (v: unknown) => (typeof v === "string" ? v : "");

/** Plain text used for search. Includes component text, never private notes. */
export function plainText(doc: Doc): string {
  const parts: string[] = [];
  walk(stripPrivate(doc) as Node, (n) => {
    if (n.type === "text" && n.text) parts.push(n.text);
    if (n.attrs) {
      for (const [k, v] of Object.entries(n.attrs)) {
        if (k === "data" && v && typeof v === "object") parts.push(...flattenStrings(v));
        else if (["caption", "alt", "summary", "title", "term", "definition"].includes(k)) parts.push(str(v));
      }
    }
    if (n.type === "paragraph" || n.type === "heading") parts.push("\n");
  });
  return parts.join(" ").replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
}

function flattenStrings(v: unknown): string[] {
  if (typeof v === "string") return /^(https?:|[0-9a-f-]{36}$)/.test(v) ? [] : [v];
  if (Array.isArray(v)) return v.flatMap(flattenStrings);
  if (v && typeof v === "object") return Object.values(v).flatMap(flattenStrings);
  return [];
}

export function collectMediaIds(doc: Doc): string[] {
  const ids: string[] = [];
  walk(doc as Node, (n) => {
    const a = n.attrs ?? {};
    if (typeof a.mediaId === "string" && a.mediaId) ids.push(a.mediaId);
    const d = a.data as Record<string, unknown> | undefined;
    if (d && typeof d === "object") {
      for (const v of Object.values(d)) if (typeof v === "string" && /^[0-9a-f-]{36}$/.test(v)) ids.push(v);
      for (const v of Object.values(d)) if (Array.isArray(v)) for (const row of v)
        if (row && typeof row === "object") for (const x of Object.values(row)) if (typeof x === "string" && /^[0-9a-f-]{36}$/.test(x)) ids.push(x);
    }
  });
  return ids;
}

export type ExtractedCite = { citeId: string; title: string; url: string; detail: string; sourceKind: string };
export function collectCites(doc: Doc): ExtractedCite[] {
  const out: ExtractedCite[] = [];
  walk(doc as Node, (n) => {
    if (n.type !== "cite") return;
    const a = n.attrs ?? {};
    out.push({ citeId: str(a.citeId), title: str(a.title), url: str(a.url), detail: str(a.detail), sourceKind: str(a.sourceKind) || "paper" });
  });
  return out;
}

export type ExtractedNote = { noteId: string; passage: string; body: string };
export function collectNotes(doc: Doc): ExtractedNote[] {
  const map = new Map<string, ExtractedNote>();
  walk(doc as Node, (n) => {
    for (const m of n.marks ?? []) {
      if (m.type !== "privateNote") continue;
      const id = str(m.attrs?.noteId) || "note";
      const prev = map.get(id);
      if (prev) prev.passage += n.text ?? "";
      else map.set(id, { noteId: id, passage: n.text ?? "", body: str(m.attrs?.note) });
    }
  });
  return [...map.values()];
}

/** Count words in public text, for reading time. */
export function readingMinutes(text: string) {
  return Math.max(1, Math.round(text.split(/\s+/).filter(Boolean).length / 220));
}

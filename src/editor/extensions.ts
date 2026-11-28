"use client";
import { Mark, Node, mergeAttributes, type Extensions } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyle, Color, FontFamily, FontSize } from "@tiptap/extension-text-style";
import Highlight from "@tiptap/extension-highlight";
import { TableKit } from "@tiptap/extension-table";
import Placeholder from "@tiptap/extension-placeholder";
import { COMPONENTS } from "@/lib/content/components";
import { ComponentView, CiteView, TechnicalView } from "./nodeviews";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    wnComponent: { insertComponent: (type: string, data: Record<string, unknown>) => ReturnType };
    definition: { setDefinition: (definition: string) => ReturnType; unsetDefinition: () => ReturnType };
    privateNote: { setPrivateNote: (noteId: string, note: string) => ReturnType; unsetPrivateNote: () => ReturnType };
    cite: { insertCite: (attrs: Record<string, string>) => ReturnType };
    technical: { insertTechnical: () => ReturnType };
  }
}

const jsonAttr = (name: string) => ({
  default: {},
  parseHTML: (el: HTMLElement) => { try { return JSON.parse(el.getAttribute(name) ?? "{}"); } catch { return {}; } },
  renderHTML: (attrs: Record<string, unknown>) => ({ [name]: JSON.stringify(attrs.data ?? {}) }),
});

/** One atom node per educational component; its fields live in `data`. */
function componentNode(type: string) {
  return Node.create({
    name: type,
    group: "block",
    atom: true,
    draggable: true,
    selectable: true,
    addAttributes() { return { data: jsonAttr("data-wn") }; },
    parseHTML() { return [{ tag: `div[data-wn-block="${type}"]` }]; },
    renderHTML({ HTMLAttributes }) { return ["div", mergeAttributes(HTMLAttributes, { "data-wn-block": type })]; },
    addNodeView() { return ReactNodeViewRenderer(ComponentView); },
  });
}

const ComponentCommands = Node.create({
  name: "wnComponentCommands",
  addCommands() {
    return {
      insertComponent: (type, data) => ({ commands }) => commands.insertContent({ type, attrs: { data } }),
    };
  },
});

const Technical = Node.create({
  name: "technical",
  group: "block",
  content: "(paragraph | bulletList | orderedList | blockquote)+",
  defining: true,
  addAttributes() {
    return { summary: { default: "Technical explanation", parseHTML: (el) => el.getAttribute("data-summary") ?? "Technical explanation", renderHTML: (a) => ({ "data-summary": a.summary }) } };
  },
  parseHTML() { return [{ tag: "div[data-wn-technical]" }]; },
  renderHTML({ HTMLAttributes }) { return ["div", mergeAttributes(HTMLAttributes, { "data-wn-technical": "" }), 0]; },
  addNodeView() { return ReactNodeViewRenderer(TechnicalView); },
  addCommands() {
    return {
      insertTechnical: () => ({ commands }) =>
        commands.insertContent({ type: "technical", attrs: { summary: "Technical explanation" }, content: [{ type: "paragraph", content: [{ type: "text", text: "Add the detail for readers who want it." }] }] }),
    };
  },
});

const Cite = Node.create({
  name: "cite",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,
  addAttributes() {
    const a = (name: string, def = "") => ({ default: def, parseHTML: (el: HTMLElement) => el.getAttribute(`data-${name}`) ?? def, renderHTML: (x: Record<string, unknown>) => ({ [`data-${name}`]: x[name] }) });
    return { citeId: a("citeId"), title: a("title"), url: a("url"), detail: a("detail"), sourceKind: a("sourceKind", "paper") };
  },
  parseHTML() { return [{ tag: "span[data-wn-cite]" }]; },
  renderHTML({ HTMLAttributes }) { return ["span", mergeAttributes(HTMLAttributes, { "data-wn-cite": "" }), "[source]"]; },
  addNodeView() { return ReactNodeViewRenderer(CiteView); },
  addCommands() {
    return { insertCite: (attrs) => ({ commands }) => commands.insertContent({ type: "cite", attrs }) };
  },
});

const Definition = Mark.create({
  name: "definition",
  inclusive: false,
  addAttributes() {
    return { definition: { default: "", parseHTML: (el) => el.getAttribute("data-definition") ?? "", renderHTML: (a) => ({ "data-definition": a.definition, title: a.definition }) } };
  },
  parseHTML() { return [{ tag: "span[data-definition]" }]; },
  renderHTML({ HTMLAttributes }) { return ["span", mergeAttributes(HTMLAttributes, { class: "ed-definition" }), 0]; },
  addCommands() {
    return {
      setDefinition: (definition) => ({ commands }) => commands.setMark(this.name, { definition }),
      unsetDefinition: () => ({ commands }) => commands.unsetMark(this.name, { extendEmptyMarkRange: true }),
    };
  },
});

/** Private editorial note attached to a passage. Stripped before anything is published. */
const PrivateNote = Mark.create({
  name: "privateNote",
  inclusive: false,
  excludes: "",
  addAttributes() {
    return {
      noteId: { default: "", parseHTML: (el) => el.getAttribute("data-note-id") ?? "", renderHTML: (a) => ({ "data-note-id": a.noteId }) },
      note: { default: "", parseHTML: (el) => el.getAttribute("data-note") ?? "", renderHTML: (a) => ({ "data-note": a.note, title: `Private note: ${a.note}` }) },
    };
  },
  parseHTML() { return [{ tag: "span[data-note-id]" }]; },
  renderHTML({ HTMLAttributes }) { return ["span", mergeAttributes(HTMLAttributes, { class: "ed-private-note" }), 0]; },
  addCommands() {
    return {
      setPrivateNote: (noteId, note) => ({ commands }) => commands.setMark(this.name, { noteId, note }),
      unsetPrivateNote: () => ({ commands }) => commands.unsetMark(this.name, { extendEmptyMarkRange: true }),
    };
  },
});

export function buildExtensions(placeholder = "Start writing your post…"): Extensions {
  return [
    StarterKit.configure({
      heading: { levels: [2, 3, 4] },
      link: { openOnClick: false, autolink: true, protocols: ["http", "https", "mailto"], HTMLAttributes: { rel: "noopener noreferrer", target: null } },
    }),
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    TextStyle, Color, FontFamily, FontSize,
    Highlight,
    TableKit.configure({ table: { resizable: false } }),
    Placeholder.configure({ placeholder }),
    ...COMPONENTS.map((c) => componentNode(c.type)),
    ComponentCommands,
    Technical,
    Cite,
    Definition,
    PrivateNote,
  ];
}

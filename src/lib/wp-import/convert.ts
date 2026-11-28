/**
 * Convert WordPress (Gutenberg block) HTML into this site's editor document.
 * Pure function: images are returned as placeholders ("wpimg:N") plus a list of URLs,
 * which the import script downloads and replaces with real media IDs.
 */
import { parse, HTMLElement, TextNode, NodeType, type Node as HNode } from "node-html-parser";
import type { Doc, Mark, Node } from "../content/types";

/** Theme/template blocks that were saved inside some pages but are not article content. */
const JUNK_BLOCKS = [
  "site-logo", "site-title", "site-tagline", "navigation", "navigation-link", "search", "query", "template-part",
  "comments", "comments-title", "comments-pagination", "comments-pagination-previous", "comments-pagination-numbers",
  "comments-pagination-next", "comment-template", "comment-author-name", "comment-date", "comment-edit-link",
  "comment-content", "comment-reply-link", "post-comments-form", "post-author", "post-author-name", "post-author-biography",
  "avatar", "social-links", "social-link", "jetpack/sharing-buttons", "jetpack/sharing-button", "post-time-to-read",
  "post-date", "post-title", "post-terms", "post-navigation-link", "jetpack/subscriptions", "jetpack/like", "loginout",
];

/** Remove junk blocks (including everything nested inside them) from the raw block HTML. */
export function stripJunkBlocks(html: string): string {
  const re = /<!--\s*(\/?)wp:([a-z0-9/-]+)(?:\s[^]*?)?\s*(\/?)-->/g;
  const tokens: { start: number; end: number; name: string; close: boolean; self: boolean }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) tokens.push({ start: m.index, end: re.lastIndex, name: m[2], close: !!m[1], self: !!m[3] });
  const cuts: [number, number][] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.close || !JUNK_BLOCKS.includes(t.name)) continue;
    if (t.self) { cuts.push([t.start, t.end]); continue; }
    let depth = 1, j = i + 1;
    for (; j < tokens.length; j++) {
      if (tokens[j].name !== t.name || tokens[j].self) continue;
      depth += tokens[j].close ? -1 : 1;
      if (depth === 0) break;
    }
    const end = j < tokens.length ? tokens[j].end : html.length;
    cuts.push([t.start, end]);
    while (i + 1 < tokens.length && tokens[i + 1].start < end) i++;
  }
  let out = "", pos = 0;
  for (const [a, b] of cuts.sort((x, y) => x[0] - y[0])) { if (a >= pos) { out += html.slice(pos, a); pos = b; } }
  return (out + html.slice(pos)).replace(/<!--[^]*?-->/g, "");
}

/** Full-size image URL (WordPress.com resizes with ?w=…; ask for a large but sensible size). */
export function imageUrl(src: string): string {
  try {
    const u = new URL(src.replace(/&amp;/g, "&"));
    u.search = "";
    u.searchParams.set("w", "2048");
    return u.toString();
  } catch { return src; }
}

type Ctx = { images: string[]; imageIndex: Map<string, number> };

function placeholder(ctx: Ctx, src: string) {
  const url = imageUrl(src);
  let i = ctx.imageIndex.get(url);
  if (i === undefined) { i = ctx.images.length; ctx.images.push(url); ctx.imageIndex.set(url, i); }
  return `wpimg:${i}`;
}

const isEl = (n: HNode): n is HTMLElement => n.nodeType === NodeType.ELEMENT_NODE;
const tag = (n: HTMLElement) => n.rawTagName?.toLowerCase() ?? "";
const cls = (n: HTMLElement) => (n.getAttribute("class") ?? "");
const imgSrc = (img: HTMLElement) => img.getAttribute("data-url") || img.getAttribute("src") || "";

function figureNode(ctx: Ctx, src: string, alt: string, caption: string): Node {
  return {
    type: "figure",
    attrs: { data: {
      mediaId: placeholder(ctx, src), figureKind: "photograph", caption, measured: "", notice: "", alt,
      credit: "", sourceTitle: "", sourceUrl: "", fit: "contain", aspect: "original", focalX: 50, focalY: 50, size: "text",
    } },
  };
}

const HEX = /color:\s*(#[0-9a-f]{6}|#[0-9a-f]{3})/i;
const BG = /background-color:\s*([^;"]+)/i;
const KNOWN_COLORS: Record<string, string> = { "#1a7a89": "#1a7a89", "#d1769f": "#d1769f", "#6b5b4f": "#6b5b4f", "#5f7f6b": "#5f7f6b" };

function marksFor(el: HTMLElement, marks: Mark[]): Mark[] {
  const t = tag(el);
  const add = (m: Mark) => (marks.some((x) => x.type === m.type) ? marks : [...marks, m]);
  switch (t) {
    case "strong": case "b": return add({ type: "bold" });
    case "em": case "i": case "cite": return add({ type: "italic" });
    case "u": return add({ type: "underline" });
    case "s": case "del": case "strike": return add({ type: "strike" });
    case "code": case "kbd": return add({ type: "code" });
    case "a": {
      const href = el.getAttribute("href") ?? "";
      return /^(https?:|mailto:|\/)/i.test(href) ? add({ type: "link", attrs: { href } }) : marks;
    }
    case "mark": case "span": {
      const style = el.getAttribute("style") ?? "";
      let out = marks;
      const c = style.match(HEX)?.[1]?.toLowerCase();
      if (c) out = [...out.filter((m) => m.type !== "textStyle"), { type: "textStyle", attrs: { color: KNOWN_COLORS[c] ?? "#1a7a89" } }];
      const bg = style.match(BG)?.[1]?.trim().toLowerCase();
      if (t === "mark" && bg && !/rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\s*\)|transparent/.test(bg)) out = [...out, { type: "highlight" }];
      if (t === "mark" && !style && !/has-inline-color/.test(cls(el))) out = [...out, { type: "highlight" }];
      return out;
    }
    default: return marks;
  }
}

/** Inline content → text nodes with marks. Images found inline are returned separately. */
function inline(nodes: HNode[], ctx: Ctx, marks: Mark[] = [], hoisted: Node[] = []): Node[] {
  const out: Node[] = [];
  for (const n of nodes) {
    if (n.nodeType === NodeType.TEXT_NODE) {
      const text = (n as TextNode).text.replace(/\s+/g, " ");
      if (text) out.push(marks.length ? { type: "text", text, marks } : { type: "text", text });
      continue;
    }
    if (!isEl(n)) continue;
    const t = tag(n);
    if (t === "br") { out.push({ type: "hardBreak" }); continue; }
    if (t === "img") { hoisted.push(figureNode(ctx, imgSrc(n), n.getAttribute("alt") ?? "", "")); continue; }
    if (t === "script" || t === "style") continue;
    out.push(...inline(n.childNodes, ctx, marksFor(n, marks), hoisted));
  }
  return out;
}

/** Trim whitespace at the edges of a run of inline nodes and merge equal neighbours. */
function tidy(nodes: Node[]): Node[] {
  const merged: Node[] = [];
  for (const n of nodes) {
    const prev = merged[merged.length - 1];
    if (prev && prev.type === "text" && n.type === "text" && JSON.stringify(prev.marks ?? []) === JSON.stringify(n.marks ?? [])) {
      prev.text = (prev.text ?? "") + (n.text ?? "");
    } else merged.push({ ...n });
  }
  while (merged.length && merged[0].type === "hardBreak") merged.shift();
  while (merged.length && merged[merged.length - 1].type === "hardBreak") merged.pop();
  if (merged[0]?.type === "text") merged[0].text = merged[0].text!.replace(/^\s+/, "");
  const last = merged[merged.length - 1];
  if (last?.type === "text") last.text = last.text!.replace(/\s+$/, "");
  return merged.filter((n) => n.type !== "text" || n.text);
}

function align(el: HTMLElement) {
  const c = cls(el) + " " + (el.getAttribute("style") ?? "");
  if (/has-text-align-center|text-align:\s*center/.test(c)) return "center";
  if (/has-text-align-right|text-align:\s*right/.test(c)) return "right";
  return null;
}

function paragraph(el: HTMLElement, ctx: Ctx): Node[] {
  const hoisted: Node[] = [];
  const content = tidy(inline(el.childNodes, ctx, [], hoisted));
  const a = align(el);
  const out: Node[] = [];
  if (content.length) out.push({ type: "paragraph", ...(a ? { attrs: { textAlign: a } } : {}), content });
  return [...out, ...hoisted];
}

function blocks(nodes: HNode[], ctx: Ctx): Node[] {
  const out: Node[] = [];
  for (const n of nodes) {
    if (n.nodeType === NodeType.TEXT_NODE) {
      const t = (n as TextNode).text.replace(/\s+/g, " ").trim();
      if (t) out.push({ type: "paragraph", content: [{ type: "text", text: t }] });
      continue;
    }
    if (!isEl(n)) continue;
    const t = tag(n);
    const c = cls(n);

    if (t === "p") { out.push(...paragraph(n, ctx)); continue; }
    if (/^h[1-6]$/.test(t)) {
      const level = Math.min(4, Math.max(2, Number(t[1])));
      const content = tidy(inline(n.childNodes, ctx));
      if (content.length) out.push({ type: "heading", attrs: { level, ...(align(n) ? { textAlign: align(n) } : {}) }, content });
      continue;
    }
    if (t === "hr") { out.push({ type: "horizontalRule" }); continue; }
    if (t === "ul" || t === "ol") {
      const items = n.childNodes.filter(isEl).filter((li) => tag(li) === "li").map((li) => {
        const inner = blocks(li.childNodes, ctx);
        return { type: "listItem", content: inner.length ? inner : [{ type: "paragraph" }] } as Node;
      });
      if (items.length) out.push({ type: t === "ul" ? "bulletList" : "orderedList", content: items });
      continue;
    }
    if (t === "blockquote") {
      const inner = blocks(n.childNodes, ctx).filter((x) => x.type !== "figure");
      if (inner.length) out.push({ type: "blockquote", content: inner });
      continue;
    }
    if (t === "pre") {
      // Verse / preformatted: keep line breaks.
      const raw = n.innerHTML.replace(/<br\s*\/?>/gi, "\n");
      const lines = parse(raw).text.replace(/\r/g, "").split("\n");
      const content: Node[] = [];
      lines.forEach((line, i) => { if (i) content.push({ type: "hardBreak" }); if (line.trim()) content.push({ type: "text", text: line.trim(), marks: [{ type: "italic" }] }); });
      const cleaned = tidy(content);
      if (cleaned.length) out.push({ type: "paragraph", attrs: { textAlign: "center" }, content: cleaned });
      continue;
    }
    // Galleries (Jetpack tiled gallery or core gallery): one gallery block.
    if (/wp-block-jetpack-tiled-gallery|wp-block-gallery|tiled-gallery/.test(c)) {
      const imgs = n.querySelectorAll("img");
      const images = imgs.map((img) => ({ mediaId: placeholder(ctx, imgSrc(img)), alt: img.getAttribute("alt") ?? "" }));
      if (images.length === 1) out.push(figureNode(ctx, imgSrc(imgs[0]), images[0].alt, ""));
      else if (images.length) {
        const caption = n.querySelector("figcaption")?.text.trim() ?? "";
        out.push({ type: "gallery", attrs: { data: { images, caption, columns: images.length === 2 || images.length === 4 ? "2" : "3" } } });
      }
      continue;
    }
    // Cover: background photo with a short line of text on top → photo with that text as its caption.
    if (/wp-block-cover/.test(c)) {
      const img = n.querySelector("img.wp-block-cover__image-background") ?? n.querySelector("img");
      const inner = n.querySelector(".wp-block-cover__inner-container");
      const innerBlocks = inner ? blocks(inner.childNodes, ctx) : [];
      const text = inner?.text.replace(/\s+/g, " ").trim() ?? "";
      if (img && text.length && text.length <= 140) {
        out.push(figureNode(ctx, imgSrc(img), "", text));
      } else {
        if (img) out.push(figureNode(ctx, imgSrc(img), "", ""));
        out.push(...innerBlocks);
      }
      continue;
    }
    // Media & text: photo, then the text.
    if (/wp-block-media-text/.test(c)) {
      const img = n.querySelector("img");
      if (img) out.push(figureNode(ctx, imgSrc(img), img.getAttribute("alt") ?? "", ""));
      const content = n.querySelector(".wp-block-media-text__content");
      if (content) out.push(...blocks(content.childNodes, ctx));
      continue;
    }
    if (t === "figure") {
      const img = n.querySelector("img");
      if (img) {
        const caption = n.querySelector("figcaption")?.text.replace(/\s+/g, " ").trim() ?? "";
        out.push(figureNode(ctx, imgSrc(img), img.getAttribute("alt") ?? "", caption));
        continue;
      }
      if (n.querySelector("blockquote")) { out.push(...blocks(n.childNodes, ctx)); continue; }
      continue; // embeds, tables etc. without an image are skipped
    }
    if (t === "img") { out.push(figureNode(ctx, imgSrc(n), n.getAttribute("alt") ?? "", "")); continue; }
    if (t === "iframe" || t === "script" || t === "style" || t === "form" || t === "button" || t === "input") continue;
    // Groups, columns and other containers: flatten.
    if (["div", "section", "article", "main", "aside", "header", "footer", "span", "a"].includes(t)) {
      out.push(...blocks(n.childNodes, ctx));
      continue;
    }
    out.push(...paragraph(n, ctx));
  }
  return out;
}

export type Converted = { doc: Doc; images: string[]; firstParagraph: string; words: number };

export function convertWordPressHtml(html: string): Converted {
  const ctx: Ctx = { images: [], imageIndex: new Map() };
  const cleaned = stripJunkBlocks(html);
  const root = parse(cleaned, { comment: false, blockTextElements: { pre: true } });
  let content = blocks(root.childNodes, ctx);
  // Drop empty paragraphs and collapse runs of separators.
  content = content.filter((n, i, arr) => !(n.type === "horizontalRule" && arr[i - 1]?.type === "horizontalRule"));
  while (content[content.length - 1]?.type === "horizontalRule") content.pop();
  const doc: Doc = { type: "doc", content: content.length ? content : [{ type: "paragraph" }] };
  const paraText = (n: Node) => (n.content ?? []).map((c) => c.text ?? "").join("").replace(/\s+/g, " ").trim();
  const firstPara = content.find((n) => n.type === "paragraph" && paraText(n).length > 40);
  const firstParagraph = firstPara ? paraText(firstPara) : "";
  const words = root.text.split(/\s+/).filter(Boolean).length;
  return { doc, images: ctx.images, firstParagraph, words };
}

/** Make a short description from the first real paragraph (cut at a sentence or word boundary). */
export function excerpt(text: string, max = 180): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const sentence = cut.lastIndexOf(". ");
  if (sentence > 80) return cut.slice(0, sentence + 1);
  return cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:\s]+$/, "") + "…";
}

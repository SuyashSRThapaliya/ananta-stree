import type { ReactNode } from "react";
import type { Doc, Mark, Node } from "@/lib/content/types";
import { FIGURE_KINDS } from "@/lib/content/components";
import { Definition } from "./Definition";
import { PredictionReveal } from "./PredictionReveal";

export type MediaInfo = { id: string; width: number; height: number; variants: number[] };
export type Cite = { n: number; citeId: string; title: string; url: string; detail: string; sourceKind: string };

export type RenderContext = {
  media: Map<string, MediaInfo>;
  cites: Cite[];
  citeIndex: Map<string, number>;
  key: number;
  mediaBase?: string;
};

export function createContext(media: Map<string, MediaInfo>): RenderContext {
  return { media, cites: [], citeIndex: new Map(), key: 0 };
}

const s = (v: unknown) => (typeof v === "string" ? v : "");
const n = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || d);

export function safeHref(href: unknown): string | null {
  const h = s(href).trim();
  if (!h) return null;
  if (/^(https?:|mailto:)/i.test(h)) return h;
  if (/^[/#]/.test(h) && !h.startsWith("//")) return h;
  return null;
}

/** Plain paragraphs from textarea input. */
function Paras({ text, className }: { text: string; className?: string }) {
  const parts = text.split(/\n{2,}|\r\n\r\n/).map((p) => p.trim()).filter(Boolean);
  return <>{parts.map((p, i) => <p key={i} className={className}>{p.split("\n").flatMap((line, j) => (j ? [<br key={j} />, line] : [line]))}</p>)}</>;
}

export function ImageEl({ m, alt, sizes, className, style, priority }: {
  m: MediaInfo; alt: string; sizes?: string; className?: string; style?: React.CSSProperties; priority?: boolean;
}) {
  const largest = m.variants[m.variants.length - 1];
  const mid = m.variants.find((w) => w >= 960) ?? largest;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/media/${m.id}/${mid}.webp`}
      srcSet={m.variants.map((w) => `/media/${m.id}/${w}.webp ${w}w`).join(", ")}
      sizes={sizes ?? "(max-width: 760px) 100vw, 720px"}
      width={m.width}
      height={m.height}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      fetchPriority={priority ? "high" : undefined}
      className={className}
      style={style}
    />
  );
}

const FONT_FAMILIES: Record<string, string> = { serif: "f-serif", "sans-serif": "f-sans", monospace: "f-mono" };
const FONT_SIZES: Record<string, string> = { small: "fs-small", large: "fs-large", "x-large": "fs-xlarge" };
export const TEXT_COLORS: Record<string, string> = {
  "#1c2a44": "c-navy", "#0f6b6b": "c-teal", "#5b6170": "c-gray", "#9b2c2c": "c-red", "#7a4b00": "c-amber",
  // Ananta Stree palette (also used by posts imported from WordPress)
  "#1a7a89": "c-wpteal", "#d1769f": "c-rose", "#6b5b4f": "c-brown", "#5f7f6b": "c-sage",
};

function applyMarks(text: ReactNode, marks: Mark[], ctx: RenderContext): ReactNode {
  let out = text;
  // Apply inner-most first so links wrap formatting.
  const order = ["code", "bold", "italic", "underline", "strike", "highlight", "textStyle", "definition", "link"];
  const sorted = [...marks].sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));
  for (const m of sorted) {
    const k = ctx.key++;
    const a = m.attrs ?? {};
    switch (m.type) {
      case "bold": out = <strong key={k}>{out}</strong>; break;
      case "italic": out = <em key={k}>{out}</em>; break;
      case "underline": out = <span key={k} className="u">{out}</span>; break;
      case "strike": out = <s key={k}>{out}</s>; break;
      case "code": out = <code key={k}>{out}</code>; break;
      case "highlight": out = <mark key={k}>{out}</mark>; break;
      case "textStyle": {
        const cls = [FONT_FAMILIES[s(a.fontFamily)], FONT_SIZES[s(a.fontSize)], TEXT_COLORS[s(a.color).toLowerCase()]].filter(Boolean).join(" ");
        if (cls) out = <span key={k} className={cls}>{out}</span>;
        break;
      }
      case "definition": out = <Definition key={k} definition={s(a.definition)}>{out}</Definition>; break;
      case "link": {
        const href = safeHref(a.href);
        if (href) {
          const ext = /^https?:/i.test(href);
          out = <a key={k} href={href} {...(ext ? { rel: "noopener noreferrer" } : {})}>{out}</a>;
        }
        break;
      }
      // privateNote and unknown marks render nothing extra
    }
  }
  return out;
}

function inline(nodes: Node[] | undefined, ctx: RenderContext): ReactNode[] {
  return (nodes ?? []).map((node) => renderNode(node, ctx));
}

function alignClass(node: Node) {
  const a = s(node.attrs?.textAlign);
  return ["center", "right", "justify"].includes(a) ? `ta-${a}` : undefined;
}

function headingId(node: Node) {
  const text = (node.content ?? []).map((c) => c.text ?? "").join("");
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || undefined;
}

export function renderNode(node: Node, ctx: RenderContext): ReactNode {
  const k = ctx.key++;
  const a = node.attrs ?? {};
  const d = (a.data ?? {}) as Record<string, unknown>;
  switch (node.type) {
    case "doc": return <>{inline(node.content, ctx)}</>;
    case "text": return <span key={k}>{applyMarks(node.text ?? "", node.marks ?? [], ctx)}</span>;
    case "paragraph": return <p key={k} className={alignClass(node)}>{inline(node.content, ctx)}</p>;
    case "heading": {
      const level = Math.min(4, Math.max(2, n(a.level, 2)));
      const Tag = `h${level}` as "h2";
      return <Tag key={k} id={headingId(node)} className={alignClass(node)}>{inline(node.content, ctx)}</Tag>;
    }
    case "hardBreak": return <br key={k} />;
    case "horizontalRule": return <hr key={k} />;
    case "blockquote": return <blockquote key={k}>{inline(node.content, ctx)}</blockquote>;
    case "bulletList": return <ul key={k}>{inline(node.content, ctx)}</ul>;
    case "orderedList": return <ol key={k} start={n(a.start, 1) !== 1 ? n(a.start, 1) : undefined}>{inline(node.content, ctx)}</ol>;
    case "listItem": return <li key={k}>{inline(node.content, ctx)}</li>;
    case "codeBlock": return <pre key={k}><code>{(node.content ?? []).map((c) => c.text ?? "").join("")}</code></pre>;
    case "table": return <Table key={k} node={node} ctx={ctx} />;
    case "cite": {
      // Number citations eagerly so the source list is complete before React renders it.
      const citeId = s(a.citeId) || `c${ctx.cites.length + 1}`;
      let num = ctx.citeIndex.get(citeId);
      const first = num === undefined;
      if (num === undefined) {
        num = ctx.cites.length + 1;
        ctx.citeIndex.set(citeId, num);
        ctx.cites.push({ n: num, citeId, title: s(a.title), url: s(a.url), detail: s(a.detail), sourceKind: s(a.sourceKind) });
      }
      return <CiteRef key={k} num={num} first={first} label={s(a.title) || `Source ${num}`} />;
    }
    case "technical":
      return (
        <details key={k} className="technical">
          <summary>{s(a.summary) || "Technical explanation"}</summary>
          <div className="technical-body">{inline(node.content, ctx)}</div>
        </details>
      );
    case "figure": return <Figure key={k} d={d} ctx={ctx} />;
    case "clinical": return <Clinical key={k} d={d} />;
    case "aiExample": return <AiExample key={k} d={d} ctx={ctx} />;
    case "modelCompare": return <ModelCompare key={k} d={d} />;
    case "ethicsCase": return <EthicsCase key={k} d={d} />;
    case "policyTable": return <PolicyTable key={k} d={d} ctx={ctx} />;
    case "gallery": {
      const items = ((Array.isArray(d.images) ? d.images : []) as Record<string, string>[])
        .map((it) => ({ m: ctx.media.get(s(it.mediaId)), alt: s(it.alt) })).filter((x) => x.m);
      if (!items.length) return null;
      const cols = s(d.columns) === "2" || items.length === 2 ? 2 : 3;
      return (
        <figure key={k} className={`gallery gallery-${cols}`}>
          <div className="gallery-grid">
            {items.map((x, i) => <ImageEl key={i} m={x.m!} alt={x.alt} sizes={`(max-width: 640px) 50vw, ${Math.round(760 / cols)}px`} />)}
          </div>
          {s(d.caption) && <figcaption>{s(d.caption)}</figcaption>}
        </figure>
      );
    }
    case "definitionBox":
      return (
        <aside key={k} className="block definition-box" aria-label={`Definition: ${s(d.term)}`}>
          <p className="block-label">Definition</p>
          <p><dfn>{s(d.term)}</dfn>: {s(d.definition)}</p>
        </aside>
      );
    default:
      return null; // unknown or private node types are never rendered
  }
}

function Table({ node, ctx }: { node: Node; ctx: RenderContext }) {
  const rows = node.content ?? [];
  const isHeaderRow = (r: Node) => (r.content ?? []).every((c) => c.type === "tableHeader");
  const head = rows.length && isHeaderRow(rows[0]) ? rows[0] : null;
  const body = head ? rows.slice(1) : rows;
  const cell = (c: Node, i: number, inHead: boolean) => {
    const props = { colSpan: n(c.attrs?.colspan, 1) > 1 ? n(c.attrs?.colspan, 1) : undefined, rowSpan: n(c.attrs?.rowspan, 1) > 1 ? n(c.attrs?.rowspan, 1) : undefined };
    if (c.type === "tableHeader") return <th key={i} scope={inHead ? "col" : "row"} {...props}>{inline(c.content, ctx)}</th>;
    return <td key={i} {...props}>{inline(c.content, ctx)}</td>;
  };
  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-label="Table">
      <table>
        {head && <thead><tr>{(head.content ?? []).map((c, i) => cell(c, i, true))}</tr></thead>}
        <tbody>{body.map((r, i) => <tr key={i}>{(r.content ?? []).map((c, j) => cell(c, j, false))}</tr>)}</tbody>
      </table>
    </div>
  );
}

function CiteRef({ num, first, label }: { num: number; first: boolean; label: string }) {
  return (
    <sup className="cite">
      <a href={`#source-${num}`} id={first ? `cite-${num}` : undefined} aria-label={`Source ${num}: ${label}`}>[{num}]</a>
    </sup>
  );
}

export function SourceList({ cites }: { cites: Cite[] }) {
  if (!cites.length) return null;
  return (
    <section className="sources" aria-labelledby="sources-heading">
      <h2 id="sources-heading">Sources</h2>
      <ol>
        {cites.map((c) => {
          const href = safeHref(c.url);
          return (
            <li key={c.n} id={`source-${c.n}`}>
              {href ? <a href={href} rel="noopener noreferrer">{c.title || href}</a> : <span>{c.title}</span>}
              {c.detail && <span className="source-detail">. {c.detail}</span>}
              {href && <span className="print-url"> {href}</span>}{" "}
              <a href={`#cite-${c.n}`} className="backlink" aria-label={`Back to reference ${c.n} in the text`}>↩︎</a>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Figure({ d, ctx }: { d: Record<string, unknown>; ctx: RenderContext }) {
  const m = ctx.media.get(s(d.mediaId));
  const kind = FIGURE_KINDS.find(([v]) => v === s(d.figureKind))?.[1] ?? "Figure";
  const cover = s(d.fit) === "cover" && s(d.aspect) !== "original";
  const aspect = s(d.aspect) !== "original" ? s(d.aspect) : undefined;
  const href = safeHref(d.sourceUrl);
  const style: React.CSSProperties = aspect
    ? { aspectRatio: aspect, objectFit: cover ? "cover" : "contain", objectPosition: `${n(d.focalX, 50)}% ${n(d.focalY, 50)}%` }
    : {};
  return (
    <figure className={`figure ${s(d.size) === "wide" ? "figure-wide" : ""}`}>
      {m ? <ImageEl m={m} alt={s(d.alt)} style={style} sizes={s(d.size) === "wide" ? "(max-width: 1000px) 100vw, 960px" : undefined} /> : null}
      {(s(d.caption) || s(d.measured) || s(d.notice) || s(d.credit) || s(d.sourceTitle)) && <figcaption>
        {s(d.figureKind) !== "photograph" && <><span className="figure-kind">{kind}.</span>{" "}</>}{s(d.caption)}
        {s(d.measured) && <span className="figure-line"><strong>What was measured:</strong> {s(d.measured)}</span>}
        {s(d.notice) && <span className="figure-line"><strong>Notice:</strong> {s(d.notice)}</span>}
        {(s(d.credit) || s(d.sourceTitle)) && (
          <span className="figure-credit">
            {s(d.credit)}
            {s(d.credit) && s(d.sourceTitle) ? " · " : ""}
            {s(d.sourceTitle) && (href ? <>Source: <a href={href} rel="noopener noreferrer">{s(d.sourceTitle)}</a></> : <>Source: {s(d.sourceTitle)}</>)}
          </span>
        )}
      </figcaption>}
    </figure>
  );
}

const OUTCOME: Record<string, string> = { yes: "Yes", no: "No", partly: "Partly", unknown: "Not reported" };
function Clinical({ d }: { d: Record<string, unknown> }) {
  return (
    <aside className="block clinical" aria-label="Clinical relevance">
      <p className="block-label">Clinical relevance</p>
      <dl>
        <dt>Which decision might this affect?</dt><dd>{s(d.decision)}</dd>
        {s(d.population) && <><dt>Who was studied?</dt><dd>{s(d.population)}</dd></>}
        <dt>Was a clinical outcome measured?</dt>
        <dd>{OUTCOME[s(d.outcomeMeasured)] ?? "Not reported"}{s(d.outcomeNote) ? `. ${s(d.outcomeNote)}` : ""}</dd>
      </dl>
      {s(d.takeaway) && <Paras text={s(d.takeaway)} />}
    </aside>
  );
}

function AiExample({ d, ctx }: { d: Record<string, unknown>; ctx: RenderContext }) {
  const inM = ctx.media.get(s(d.inputMediaId));
  const outM = ctx.media.get(s(d.outputMediaId));
  return (
    <section className="block ai-example" aria-label={s(d.title) || "AI worked example"}>
      <p className="block-label">AI worked example</p>
      {s(d.title) && <h3>{s(d.title)}</h3>}
      {s(d.task) && <Paras text={s(d.task)} />}
      <ol className="ai-steps">
        <li><span className="step-label">1. Input</span>{inM && <ImageEl m={inM} alt="Input to the model" />}<Paras text={s(d.input)} /></li>
        <li><span className="step-label">2. Model output</span>{outM && <ImageEl m={outM} alt="Output from the model" />}<Paras text={s(d.output)} /></li>
        <li><span className="step-label">3. How it was evaluated</span><Paras text={s(d.evaluation)} /></li>
      </ol>
      {s(d.technical) && (
        <details className="technical"><summary>Technical detail</summary><div className="technical-body"><Paras text={s(d.technical)} /></div></details>
      )}
    </section>
  );
}

type Row = Record<string, string>;
function ModelCompare({ d }: { d: Record<string, unknown> }) {
  const rows = (Array.isArray(d.rows) ? d.rows : []) as Row[];
  const options = ((Array.isArray(d.options) ? d.options : []) as Row[]).map((o) => s(o.text)).filter(Boolean);
  const numeric = rows.length > 0 && rows.every((r) => !isNaN(parseFloat(r.a)) && !isNaN(parseFloat(r.b)));
  const aName = s(d.aName) || "Model A";
  const bName = s(d.bName) || "Model B";
  return (
    <section className="block model-compare" aria-label="Model comparison">
      <p className="block-label">Two models, one observation</p>
      <Paras text={s(d.observation)} className="observation" />
      <div className="model-columns">
        <div><h3>{aName}</h3>{s(d.aExplanation) && <Paras text={s(d.aExplanation)} />}{s(d.aPrediction) && <p><strong>Predicts:</strong> {s(d.aPrediction)}</p>}</div>
        <div><h3>{bName}</h3>{s(d.bExplanation) && <Paras text={s(d.bExplanation)} />}{s(d.bPrediction) && <p><strong>Predicts:</strong> {s(d.bPrediction)}</p>}</div>
      </div>
      {numeric && <BarChart rows={rows} aName={aName} bName={bName} measure={s(d.measure)} />}
      {rows.length > 0 && (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Model predictions table">
          <table>
            <caption>{s(d.measure) ? `Predicted ${s(d.measure)}` : "Predictions by condition"}</caption>
            <thead><tr><th scope="col">Condition</th><th scope="col">{aName}</th><th scope="col">{bName}</th></tr></thead>
            <tbody>{rows.map((r, i) => <tr key={i}><th scope="row">{r.condition}</th><td>{r.a}</td><td>{r.b}</td></tr>)}</tbody>
          </table>
        </div>
      )}
      {s(d.question) && options.length > 1 && (
        <PredictionReveal question={s(d.question)} options={options} answer={Math.max(1, n(d.answer, 1))} reveal={s(d.reveal)} />
      )}
    </section>
  );
}

function BarChart({ rows, aName, bName, measure }: { rows: Row[]; aName: string; bName: string; measure: string }) {
  const vals = rows.flatMap((r) => [parseFloat(r.a), parseFloat(r.b)]);
  const max = Math.max(...vals, 0) || 1;
  const W = 600, rowH = 52, top = 28, labelW = 150;
  const H = top + rows.length * rowH + 10;
  const scale = (v: number) => Math.max(0, (v / max) * (W - labelW - 60));
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Bar chart of predicted ${measure || "values"} for ${aName} and ${bName}. The same values appear in the table below.`}>
        <g fontSize="13" fill="currentColor">
          <rect x={labelW} y={4} width={12} height={12} className="bar-a" /><text x={labelW + 18} y={15}>{aName}</text>
          <rect x={labelW + 170} y={4} width={12} height={12} className="bar-b" /><text x={labelW + 188} y={15}>{bName}</text>
          {rows.map((r, i) => {
            const y = top + i * rowH;
            const a = parseFloat(r.a), b = parseFloat(r.b);
            return (
              <g key={i}>
                <text x={labelW - 8} y={y + 22} textAnchor="end">{r.condition.slice(0, 22)}</text>
                <rect x={labelW} y={y + 4} width={scale(a)} height={18} className="bar-a" />
                <text x={labelW + scale(a) + 6} y={y + 18}>{r.a}</text>
                <rect x={labelW} y={y + 24} width={scale(b)} height={18} className="bar-b" />
                <text x={labelW + scale(b) + 6} y={y + 38}>{r.b}</text>
              </g>
            );
          })}
        </g>
      </svg>
      {measure && <figcaption>Predicted {measure}. Values are listed in the table.</figcaption>}
    </figure>
  );
}

function EthicsCase({ d }: { d: Record<string, unknown> }) {
  return (
    <section className="block ethics-case" aria-label={s(d.title) || "Hypothetical case"}>
      <p className="block-label">Hypothetical case</p>
      {s(d.title) && <h3>{s(d.title)}</h3>}
      <Paras text={s(d.scenario)} />
      <p className="reflect"><strong>Reflect:</strong> {s(d.question)}</p>
      {(s(d.changedDetail) || s(d.reasoning)) && (
        <details>
          <summary>Change one detail</summary>
          <div className="technical-body">
            {s(d.changedDetail) && <Paras text={s(d.changedDetail)} />}
            {s(d.reasoning) && <><p className="block-label">How the reasoning shifts</p><Paras text={s(d.reasoning)} /></>}
          </div>
        </details>
      )}
    </section>
  );
}

function PolicyTable({ d }: { d: Record<string, unknown>; ctx: RenderContext }) {
  const rows = (Array.isArray(d.rows) ? d.rows : []) as Row[];
  if (!rows.length) return null;
  return (
    <div className="block policy-table table-wrap" tabIndex={0} role="region" aria-label={s(d.caption) || "Policy decisions"}>
      <table>
        <caption><span className="block-label">Policy decision</span> {s(d.caption)}</caption>
        <thead><tr>
          <th scope="col">Institution</th><th scope="col">Decision</th><th scope="col">Date</th>
          <th scope="col">Options considered</th><th scope="col">Who is affected</th><th scope="col">Primary document</th>
        </tr></thead>
        <tbody>{rows.map((r, i) => {
          const href = safeHref(r.documentUrl);
          return (
            <tr key={i}>
              <th scope="row">{r.institution}</th><td>{r.decision}</td><td>{r.date}</td><td>{r.options}</td><td>{r.affected}</td>
              <td>{href ? <a href={href} rel="noopener noreferrer">{r.documentTitle || "Document"}</a> : r.documentTitle}</td>
            </tr>
          );
        })}</tbody>
      </table>
    </div>
  );
}

/** Render a full document and return the body plus collected sources. */
export function renderDoc(doc: Doc, media: Map<string, MediaInfo>) {
  const ctx = createContext(media);
  const body = renderNode(doc as Node, ctx);
  return { body, cites: ctx.cites };
}

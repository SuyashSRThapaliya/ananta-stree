"use client";
import { NodeViewContent, NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { COMPONENT_MAP, FIGURE_KINDS } from "@/lib/content/components";

/** Ask the editor shell to open the edit dialog for the node at `pos`. */
export function requestEdit(detail: { kind: "component" | "cite"; type: string; pos: number; data: Record<string, unknown> }) {
  window.dispatchEvent(new CustomEvent("wn:edit-node", { detail }));
}

const str = (v: unknown) => (typeof v === "string" ? v : "");

function summary(type: string, d: Record<string, unknown>): string {
  switch (type) {
    case "clinical": return str(d.decision);
    case "aiExample": return str(d.title) || str(d.task) || str(d.input);
    case "modelCompare": return `${str(d.aName)} vs ${str(d.bName)}: ${str(d.observation)}`;
    case "ethicsCase": return str(d.title) || str(d.scenario);
    case "policyTable": return `${str(d.caption) || "Policy decisions"} · ${(Array.isArray(d.rows) ? d.rows.length : 0)} row(s)`;
    case "definitionBox": return `${str(d.term)}: ${str(d.definition)}`;
    default: return "";
  }
}

export function ComponentView({ node, getPos, deleteNode, selected }: ReactNodeViewProps) {
  const type = node.type.name;
  const spec = COMPONENT_MAP[type];
  const d = (node.attrs.data ?? {}) as Record<string, unknown>;
  const edit = () => { const pos = getPos(); if (typeof pos === "number") requestEdit({ kind: "component", type, pos, data: d }); };
  const missing = spec?.fields.filter((f) => "required" in f && f.required && !d[f.name]).map((f) => f.label) ?? [];
  return (
    <NodeViewWrapper className={`ed-block ${selected ? "is-selected" : ""}`} data-type={type}>
      <div className="ed-block-head" contentEditable={false}>
        <span className="ed-block-label">{spec?.label ?? type}</span>
        <span className="ed-block-actions">
          <button type="button" onClick={edit}>Edit</button>
          <button type="button" onClick={() => deleteNode()} aria-label={`Remove ${spec?.label ?? type}`}>Remove</button>
        </span>
      </div>
      <div className="ed-block-body" contentEditable={false} onDoubleClick={edit}>
        {type === "figure" ? (
          <figure className="ed-figure">
            {str(d.mediaId) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/media/${str(d.mediaId)}/preview.webp`} alt={str(d.alt)}
                style={str(d.aspect) !== "original" ? { aspectRatio: str(d.aspect), objectFit: str(d.fit) === "cover" ? "cover" : "contain", objectPosition: `${d.focalX ?? 50}% ${d.focalY ?? 50}%` } : undefined} />
            ) : <div className="ed-figure-empty">No image chosen yet</div>}
            <figcaption>
              <strong>{FIGURE_KINDS.find(([v]) => v === str(d.figureKind))?.[1] ?? "Figure"}.</strong> {str(d.caption) || <em>No caption</em>}
            </figcaption>
          </figure>
        ) : type === "gallery" && Array.isArray(d.images) && d.images.length ? (
          <div className="ed-gallery">
            {(d.images as Record<string, string>[]).filter((x) => x.mediaId).map((x, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={i} src={`/media/${x.mediaId}/preview.webp`} alt={x.alt ?? ""} />
            ))}
          </div>
        ) : (
          <p className="ed-block-summary">{summary(type, d) || <em>Empty. Click Edit to fill it in.</em>}</p>
        )}
        {missing.length > 0 && <p className="ed-block-warning">Missing: {missing.join(", ")}</p>}
      </div>
    </NodeViewWrapper>
  );
}

export function CiteView({ node, getPos, selected }: ReactNodeViewProps) {
  const a = node.attrs as Record<string, string>;
  const edit = () => { const pos = getPos(); if (typeof pos === "number") requestEdit({ kind: "cite", type: "cite", pos, data: a }); };
  return (
    <NodeViewWrapper as="span" className={`ed-cite ${selected ? "is-selected" : ""}`}>
      <button type="button" contentEditable={false} onClick={edit} title={`${a.title}${a.detail ? ` (${a.detail})` : ""}\n${a.url}`}>
        [{a.title ? a.title.slice(0, 24) + (a.title.length > 24 ? "…" : "") : "source"}]
      </button>
    </NodeViewWrapper>
  );
}

export function TechnicalView({ node, updateAttributes }: ReactNodeViewProps) {
  return (
    <NodeViewWrapper className="ed-technical">
      <div className="ed-technical-head" contentEditable={false}>
        <span className="ed-block-label">Expandable explanation</span>
        <input aria-label="Summary line readers click to expand" value={node.attrs.summary} onChange={(e) => updateAttributes({ summary: e.target.value })} />
      </div>
      <NodeViewContent className="ed-technical-body" />
    </NodeViewWrapper>
  );
}

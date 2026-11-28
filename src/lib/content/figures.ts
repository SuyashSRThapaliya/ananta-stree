import type { Doc, Node } from "./types";
import { walk } from "./walk";

/** Find the alt text and caption the author wrote for an image elsewhere in the post. */
export function figureInfo(doc: Doc | null, mediaId: string | null) {
  let found: { alt: string; caption: string; kind: string } | null = null;
  if (!doc || !mediaId) return null;
  walk(doc as Node, (n) => {
    const d = (n.attrs?.data ?? {}) as Record<string, string>;
    if (!found && n.type === "figure" && d.mediaId === mediaId) found = { alt: d.alt ?? "", caption: d.caption ?? "", kind: d.figureKind ?? "" };
  });
  return found as { alt: string; caption: string; kind: string } | null;
}

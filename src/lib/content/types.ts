/** TipTap/ProseMirror JSON document shape. */
export type Mark = { type: string; attrs?: Record<string, unknown> };
export type Node = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: Node[];
  text?: string;
  marks?: Mark[];
};
export type Doc = { type: "doc"; content?: Node[] };

export const EMPTY_DOC: Doc = { type: "doc", content: [{ type: "paragraph" }] };

export const ARTICLE_KINDS = {
  article: "Article",
  personal_story: "Personal story",
  research: "Evidence-based guide",
  recipe: "Recipe",
  practice: "Practice / routine",
} as const;
export type ArticleKind = keyof typeof ARTICLE_KINDS;

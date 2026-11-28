/**
 * Educational components the author can insert into an post.
 * The same specs drive the editor's forms and the public renderer.
 */

export type Field =
  | { name: string; label: string; type: "text" | "url" | "textarea"; help?: string; required?: boolean; placeholder?: string }
  | { name: string; label: string; type: "number"; help?: string; min?: number; max?: number }
  | { name: string; label: string; type: "select"; options: [string, string][]; help?: string }
  | { name: string; label: string; type: "media"; help?: string; required?: boolean }
  | { name: string; label: string; type: "rows"; fields: Field[]; help?: string; addLabel: string };

export type ComponentSpec = {
  type: string;
  label: string;
  description: string;
  fields: Field[];
  defaults: Record<string, unknown>;
};

export const FIGURE_KINDS: [string, string][] = [
  ["conceptual", "Conceptual illustration"],
  ["hypothetical", "Hypothetical example"],
  ["research", "Research figure"],
  ["diagram", "Diagram"],
  ["photograph", "Photograph"],
];

export const COMPONENTS: ComponentSpec[] = [
  {
    type: "figure",
    label: "Image with caption",
    description: "An image or diagram with a caption that says what was measured, what to notice, and where it came from.",
    fields: [
      { name: "mediaId", label: "Image", type: "media", required: true },
      { name: "figureKind", label: "What kind of figure is this?", type: "select", options: FIGURE_KINDS, help: "Shown to readers so they can tell illustrations, hypothetical examples and research figures apart." },
      { name: "caption", label: "Caption", type: "textarea", required: true },
      { name: "measured", label: "What was measured", type: "text", help: "For research figures. Leave blank to hide." },
      { name: "notice", label: "What should the reader notice?", type: "textarea" },
      { name: "alt", label: "Alt text (describe the image for screen readers)", type: "textarea", required: true },
      { name: "credit", label: "Credit", type: "text", placeholder: "Photo by …" },
      { name: "sourceTitle", label: "Source title", type: "text" },
      { name: "sourceUrl", label: "Source link", type: "url" },
      { name: "fit", label: "Cropping", type: "select", options: [["contain", "Show the full image (never crop labels)"], ["cover", "Crop to the frame below"]] },
      { name: "aspect", label: "Frame shape", type: "select", options: [["original", "Original"], ["16/9", "Wide 16:9"], ["3/2", "3:2"], ["4/3", "4:3"], ["1/1", "Square"]] },
      { name: "focalX", label: "Crop focus, left → right (%)", type: "number", min: 0, max: 100 },
      { name: "focalY", label: "Crop focus, top → bottom (%)", type: "number", min: 0, max: 100 },
      { name: "size", label: "Width", type: "select", options: [["text", "Text width"], ["wide", "Wide"]] },
    ],
    defaults: { mediaId: "", figureKind: "conceptual", caption: "", measured: "", notice: "", alt: "", credit: "", sourceTitle: "", sourceUrl: "", fit: "contain", aspect: "original", focalX: 50, focalY: 50, size: "text" },
  },
  {
    type: "clinical",
    label: "Health note",
    description: "Which patient decision a finding might affect, who was studied, and whether a clinical outcome was measured.",
    fields: [
      { name: "decision", label: "Which patient decision might this affect?", type: "textarea", required: true },
      { name: "population", label: "Who was studied?", type: "textarea" },
      { name: "outcomeMeasured", label: "Did the researchers measure a clinical outcome?", type: "select", options: [["no", "No"], ["yes", "Yes"], ["partly", "Partly"], ["unknown", "Not reported"]] },
      { name: "outcomeNote", label: "Explain", type: "textarea" },
      { name: "takeaway", label: "What this means for now", type: "textarea" },
    ],
    defaults: { decision: "", population: "", outcomeMeasured: "no", outcomeNote: "", takeaway: "" },
  },
  {
    type: "aiExample",
    label: "AI worked example",
    description: "An illustrated input → output → evaluation sequence, with optional technical detail.",
    fields: [
      { name: "title", label: "Title", type: "text" },
      { name: "task", label: "What was the model asked to do?", type: "textarea" },
      { name: "input", label: "Input", type: "textarea", required: true },
      { name: "inputMediaId", label: "Input image (optional)", type: "media" },
      { name: "output", label: "Model output", type: "textarea", required: true },
      { name: "outputMediaId", label: "Output image (optional)", type: "media" },
      { name: "evaluation", label: "How did researchers evaluate it?", type: "textarea", required: true },
      { name: "technical", label: "Technical detail (optional, shown on request)", type: "textarea" },
    ],
    defaults: { title: "", task: "", input: "", inputMediaId: "", output: "", outputMediaId: "", evaluation: "", technical: "" },
  },
  {
    type: "modelCompare",
    label: "Computational model comparison",
    description: "Two explanations of one observation, their predictions, a chart and table, and a prediction-and-reveal exercise.",
    fields: [
      { name: "observation", label: "The observation both models explain", type: "textarea", required: true },
      { name: "aName", label: "Model A name", type: "text", required: true },
      { name: "aExplanation", label: "Model A explanation", type: "textarea" },
      { name: "aPrediction", label: "Model A predicts…", type: "textarea" },
      { name: "bName", label: "Model B name", type: "text", required: true },
      { name: "bExplanation", label: "Model B explanation", type: "textarea" },
      { name: "bPrediction", label: "Model B predicts…", type: "textarea" },
      { name: "measure", label: "What the numbers measure (axis label)", type: "text" },
      { name: "rows", label: "Predictions by condition", type: "rows", addLabel: "Add condition", fields: [
        { name: "condition", label: "Condition", type: "text" },
        { name: "a", label: "Model A", type: "text" },
        { name: "b", label: "Model B", type: "text" },
      ] },
      { name: "question", label: "Prediction question for readers", type: "textarea" },
      { name: "options", label: "Answer options", type: "rows", addLabel: "Add option", fields: [{ name: "text", label: "Option", type: "text" }] },
      { name: "answer", label: "Number of the best answer (1, 2, 3…)", type: "number", min: 1, max: 10 },
      { name: "reveal", label: "Explanation shown after the reveal", type: "textarea" },
    ],
    defaults: { observation: "", aName: "Model A", aExplanation: "", aPrediction: "", bName: "Model B", bExplanation: "", bPrediction: "", measure: "", rows: [], question: "", options: [], answer: 1, reveal: "" },
  },
  {
    type: "ethicsCase",
    label: "Reflection scenario",
    description: "A clearly labeled hypothetical scenario, a reflection question, and how changing one detail affects the reasoning.",
    fields: [
      { name: "title", label: "Title", type: "text" },
      { name: "scenario", label: "Hypothetical scenario", type: "textarea", required: true },
      { name: "question", label: "Reflection question", type: "textarea", required: true },
      { name: "changedDetail", label: "Now change one detail…", type: "textarea" },
      { name: "reasoning", label: "How the reasoning changes", type: "textarea" },
    ],
    defaults: { title: "", scenario: "", question: "", changedDetail: "", reasoning: "" },
  },
  {
    type: "policyTable",
    label: "Policy decision",
    description: "A compact table: institution, decision, date, options, who is affected, and the primary public document.",
    fields: [
      { name: "caption", label: "Table caption", type: "text" },
      { name: "rows", label: "Decisions", type: "rows", addLabel: "Add decision", fields: [
        { name: "institution", label: "Institution", type: "text" },
        { name: "decision", label: "Decision", type: "textarea" },
        { name: "date", label: "Date", type: "text" },
        { name: "options", label: "Options considered", type: "textarea" },
        { name: "affected", label: "Who is affected", type: "textarea" },
        { name: "documentTitle", label: "Primary document", type: "text" },
        { name: "documentUrl", label: "Document link", type: "url" },
      ] },
    ],
    defaults: { caption: "", rows: [] },
  },
  {
    type: "gallery",
    label: "Image gallery",
    description: "Two or more photos shown side by side in a grid.",
    fields: [
      { name: "images", label: "Photos", type: "rows", addLabel: "Add photo", fields: [
        { name: "mediaId", label: "Photo", type: "media" },
        { name: "alt", label: "Alt text (describe the photo)", type: "text" },
      ] },
      { name: "caption", label: "Caption (optional)", type: "text" },
      { name: "columns", label: "Photos per row", type: "select", options: [["2", "2"], ["3", "3"]] },
    ],
    defaults: { images: [], caption: "", columns: "3" },
  },
  {
    type: "definitionBox",
    label: "Definition",
    description: "Define a term in plain language where readers first need it.",
    fields: [
      { name: "term", label: "Term", type: "text", required: true },
      { name: "definition", label: "Plain-language definition", type: "textarea", required: true },
    ],
    defaults: { term: "", definition: "" },
  },
];

/** Blocks offered in this site's editor menu. (Others still render if present.) */
export const MENU_COMPONENTS = ["figure", "gallery", "clinical", "ethicsCase", "definitionBox"];

export const COMPONENT_MAP = Object.fromEntries(COMPONENTS.map((c) => [c.type, c]));
export const COMPONENT_TYPES = COMPONENTS.map((c) => c.type);

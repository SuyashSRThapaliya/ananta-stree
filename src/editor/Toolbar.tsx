"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useEditorState, type Editor } from "@tiptap/react";
import { Icon } from "./icons";
import { COMPONENTS, MENU_COMPONENTS } from "@/lib/content/components";

export const TEXT_COLORS: [string, string][] = [
  ["#1c2a44", "Navy (default)"], ["#0f6b6b", "Teal"], ["#5b6170", "Gray"], ["#9b2c2c", "Red"], ["#7a4b00", "Amber"],
];

function Menu({ label, icon, text, children, testId, width }: { label: string; icon?: string; text?: string; children: (close: () => void) => ReactNode; testId?: string; width?: number }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDoc); document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDoc); document.removeEventListener("keydown", onKey); };
  }, [open]);
  return (
    <div className="tb-menu" ref={ref}>
      <button type="button" className="tb-btn tb-drop" aria-haspopup="menu" aria-expanded={open} aria-label={label} title={label}
        onMouseDown={(e) => e.preventDefault()} onClick={() => setOpen((o) => !o)} data-testid={testId}>
        {icon && <Icon name={icon} />}{text && <span className="tb-text">{text}</span>}<Icon name="caret" size={14} />
      </button>
      {open && <div className="tb-pop" role="menu" style={width ? { minWidth: width } : undefined}>{children(() => setOpen(false))}</div>}
    </div>
  );
}

function Item({ onClick, children, active, disabled }: { onClick: () => void; children: ReactNode; active?: boolean; disabled?: boolean }) {
  return (
    <button type="button" role="menuitem" className={`tb-item ${active ? "active" : ""}`} disabled={disabled}
      onMouseDown={(e) => e.preventDefault()} onClick={onClick}>{children}</button>
  );
}

function Btn({ icon, label, onClick, active, disabled, testId }: { icon: string; label: string; onClick: () => void; active?: boolean; disabled?: boolean; testId?: string }) {
  return (
    <button type="button" className={`tb-btn ${active ? "active" : ""}`} aria-label={label} title={label} aria-pressed={active}
      disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={onClick} data-testid={testId}>
      <Icon name={icon} />
    </button>
  );
}

const Sep = () => <span className="tb-sep" aria-hidden="true" />;

export type ToolbarActions = {
  mode: "compose" | "html";
  setMode: (m: "compose" | "html") => void;
  onLink: () => void;
  onImageUpload: () => void;
  onImageLibrary: () => void;
  onComponent: (type: string) => void;
  onCite: () => void;
  onDefine: () => void;
  onNote: () => void;
};

export function Toolbar({ editor, actions }: { editor: Editor; actions: ToolbarActions }) {
  const st = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"), italic: e.isActive("italic"), underline: e.isActive("underline"), strike: e.isActive("strike"),
      code: e.isActive("code"), link: e.isActive("link"), highlight: e.isActive("highlight"),
      h2: e.isActive("heading", { level: 2 }), h3: e.isActive("heading", { level: 3 }), h4: e.isActive("heading", { level: 4 }),
      bullet: e.isActive("bulletList"), ordered: e.isActive("orderedList"), quote: e.isActive("blockquote"),
      table: e.isActive("table"), definition: e.isActive("definition"), note: e.isActive("privateNote"),
      canUndo: e.can().undo(), canRedo: e.can().redo(),
      align: (["center", "right", "justify"] as const).find((a) => e.isActive({ textAlign: a })) ?? "left",
      empty: e.state.selection.empty,
    }),
  });
  const c = () => editor.chain().focus();
  const html = actions.mode === "html";
  const style = st.h2 ? "Heading" : st.h3 ? "Subheading" : st.h4 ? "Minor heading" : "Normal";

  return (
    <div className="toolbar" role="toolbar" aria-label="Formatting">
      <Menu label="Editor view" icon="pencil" testId="view-menu">
        {(close) => <>
          <Item active={!html} onClick={() => { actions.setMode("compose"); close(); }}>Compose view</Item>
          <Item active={html} onClick={() => { actions.setMode("html"); close(); }}>HTML view</Item>
        </>}
      </Menu>
      <Sep />
      <Btn icon="undo" label="Undo (Ctrl+Z)" disabled={html || !st.canUndo} onClick={() => c().undo().run()} />
      <Btn icon="redo" label="Redo (Ctrl+Y)" disabled={html || !st.canRedo} onClick={() => c().redo().run()} />
      <Sep />
      {!html && <>
        <Menu label="Font" icon="font">{(close) => <>
          <Item onClick={() => { c().unsetFontFamily().run(); close(); }}><span style={{ fontFamily: "var(--ed-serif)" }}>Default serif</span></Item>
          <Item onClick={() => { c().setFontFamily("sans-serif").run(); close(); }}><span style={{ fontFamily: "var(--ed-sans)" }}>Sans serif</span></Item>
          <Item onClick={() => { c().setFontFamily("monospace").run(); close(); }}><span style={{ fontFamily: "monospace" }}>Monospace</span></Item>
        </>}</Menu>
        <Menu label="Font size" icon="fontSize">{(close) => <>
          <Item onClick={() => { c().setFontSize("small").run(); close(); }}>Small</Item>
          <Item onClick={() => { c().unsetFontSize().run(); close(); }}>Normal</Item>
          <Item onClick={() => { c().setFontSize("large").run(); close(); }}>Large</Item>
          <Item onClick={() => { c().setFontSize("x-large").run(); close(); }}>Largest</Item>
        </>}</Menu>
        <Menu label="Paragraph style" text={style} testId="style-menu">{(close) => <>
          <Item active={st.h2} onClick={() => { c().toggleHeading({ level: 2 }).run(); close(); }}><span className="tb-h2">Heading</span></Item>
          <Item active={st.h3} onClick={() => { c().toggleHeading({ level: 3 }).run(); close(); }}><span className="tb-h3">Subheading</span></Item>
          <Item active={st.h4} onClick={() => { c().toggleHeading({ level: 4 }).run(); close(); }}><span className="tb-h4">Minor heading</span></Item>
          <Item active={style === "Normal"} onClick={() => { c().setParagraph().run(); close(); }}>Normal</Item>
        </>}</Menu>
        <Sep />
        <Btn icon="bold" label="Bold (Ctrl+B)" active={st.bold} onClick={() => c().toggleBold().run()} />
        <Btn icon="italic" label="Italic (Ctrl+I)" active={st.italic} onClick={() => c().toggleItalic().run()} />
        <Btn icon="underline" label="Underline (Ctrl+U)" active={st.underline} onClick={() => c().toggleUnderline().run()} />
        <Btn icon="strike" label="Strikethrough" active={st.strike} onClick={() => c().toggleStrike().run()} />
        <Menu label="Text color" icon="textColor">{(close) => <div className="tb-swatches">
          {TEXT_COLORS.map(([hex, name]) => (
            <button key={hex} type="button" role="menuitem" className="tb-swatch" style={{ background: hex }} aria-label={name} title={name}
              onMouseDown={(e) => e.preventDefault()} onClick={() => { (hex === "#1c2a44" ? c().unsetColor() : c().setColor(hex)).run(); close(); }} />
          ))}
        </div>}</Menu>
        <Btn icon="highlight" label="Highlight" active={st.highlight} onClick={() => c().toggleHighlight().run()} />
        <Sep />
        <Btn icon="link" label="Link (Ctrl+K)" active={st.link} onClick={actions.onLink} testId="tb-link" />
        <Menu label="Insert image" icon="image" testId="image-menu">{(close) => <>
          <Item onClick={() => { actions.onImageUpload(); close(); }}>Upload from computer</Item>
          <Item onClick={() => { actions.onImageLibrary(); close(); }}>Choose from library</Item>
        </>}</Menu>
        <Menu label="Insert block" icon="blocks" testId="blocks-menu" width={280}>{(close) => <>
          {COMPONENTS.filter((c) => MENU_COMPONENTS.includes(c.type)).map((comp) => (
            <Item key={comp.type} onClick={() => { actions.onComponent(comp.type); close(); }}>
              <span className="tb-item-title">{comp.label}</span>
            </Item>
          ))}
          <Item onClick={() => { c().insertTechnical().run(); close(); }}><span className="tb-item-title">Expandable technical explanation</span></Item>
          <Item onClick={() => { c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(); close(); }}><span className="tb-item-title">Table</span></Item>
        </>}</Menu>
        <Btn icon="cite" label="Cite a source" onClick={actions.onCite} testId="tb-cite" />
        <button type="button" className={`tb-btn tb-textbtn ${st.definition ? "active" : ""}`} title="Define a term (select it first)" aria-label="Define a term"
          disabled={st.empty && !st.definition} onMouseDown={(e) => e.preventDefault()} onClick={actions.onDefine} data-testid="tb-define">Df</button>
        <Btn icon="note" label="Private note (never published)" active={st.note} disabled={st.empty && !st.note} onClick={actions.onNote} testId="tb-note" />
        <Btn icon="code" label="Code" active={st.code} onClick={() => c().toggleCode().run()} />
        <Sep />
        <Menu label="Alignment" icon={st.align === "left" ? "alignLeft" : st.align === "center" ? "alignCenter" : st.align === "right" ? "alignRight" : "alignJustify"}>{(close) => <div className="tb-row">
          {(["left", "center", "right", "justify"] as const).map((a) => (
            <Btn key={a} icon={`align${a[0].toUpperCase()}${a.slice(1)}`} label={`Align ${a}`} active={st.align === a}
              onClick={() => { (a === "left" ? c().unsetTextAlign() : c().setTextAlign(a)).run(); close(); }} />
          ))}
        </div>}</Menu>
        <Btn icon="indent" label="Indent list item" disabled={!st.bullet && !st.ordered} onClick={() => c().sinkListItem("listItem").run()} />
        <Btn icon="outdent" label="Outdent list item" disabled={!st.bullet && !st.ordered} onClick={() => c().liftListItem("listItem").run()} />
        <Sep />
        <Btn icon="bullets" label="Bulleted list" active={st.bullet} onClick={() => c().toggleBulletList().run()} />
        <Btn icon="numbers" label="Numbered list" active={st.ordered} onClick={() => c().toggleOrderedList().run()} />
        <Btn icon="quote" label="Quote" active={st.quote} onClick={() => c().toggleBlockquote().run()} />
        <Btn icon="rule" label="Section break" onClick={() => c().setHorizontalRule().run()} />
        <Sep />
        <Menu label="Table" icon="table">{(close) => <>
          <Item onClick={() => { c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(); close(); }}>Insert table</Item>
          <Item disabled={!st.table} onClick={() => { c().addRowAfter().run(); close(); }}>Add row below</Item>
          <Item disabled={!st.table} onClick={() => { c().addColumnAfter().run(); close(); }}>Add column right</Item>
          <Item disabled={!st.table} onClick={() => { c().deleteRow().run(); close(); }}>Delete row</Item>
          <Item disabled={!st.table} onClick={() => { c().deleteColumn().run(); close(); }}>Delete column</Item>
          <Item disabled={!st.table} onClick={() => { c().toggleHeaderRow().run(); close(); }}>Toggle header row</Item>
          <Item disabled={!st.table} onClick={() => { c().deleteTable().run(); close(); }}>Delete table</Item>
        </>}</Menu>
        <Sep />
        <Btn icon="clear" label="Remove formatting" onClick={() => {
          // Keep private notes, definitions and links; clear visual formatting only.
          let ch = c();
          for (const m of ["bold", "italic", "underline", "strike", "code", "highlight", "textStyle"]) ch = ch.unsetMark(m);
          ch.clearNodes().run();
        }} />
      </>}
      {html && <span className="tb-note">Editing HTML. Unsupported tags are removed when you switch back to Compose view.</span>}
    </div>
  );
}

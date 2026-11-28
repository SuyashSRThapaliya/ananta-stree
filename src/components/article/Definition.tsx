"use client";
import { useId, useState, type ReactNode } from "react";

/** An inline term the reader can expand to see a plain-language definition. */
export function Definition({ definition, children }: { definition: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <span className="definition">
      <button type="button" className="definition-term" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        {children}
      </button>
      <span id={id} role="note" className="definition-text" hidden={!open}>
        {" "}({definition})
      </span>
    </span>
  );
}

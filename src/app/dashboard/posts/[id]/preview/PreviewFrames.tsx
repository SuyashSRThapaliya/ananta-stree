"use client";
import { useState } from "react";

export function PreviewFrames({ id }: { id: string }) {
  const [view, setView] = useState<"desktop" | "mobile" | "both">("both");
  const src = `/preview/${id}`;
  return (
    <>
      <div className="preview-toggle" role="group" aria-label="Preview size">
        {(["both", "desktop", "mobile"] as const).map((v) => (
          <button key={v} type="button" aria-pressed={view === v} className={view === v ? "active" : ""} onClick={() => setView(v)}>
            {v === "both" ? "Side by side" : v[0].toUpperCase() + v.slice(1)}
          </button>
        ))}
      </div>
      <div className="preview-frames">
        {view !== "mobile" && <div className="frame desktop"><span>Desktop · 1280px</span><iframe title="Desktop preview" src={src} /></div>}
        {view !== "desktop" && <div className="frame mobile"><span>Phone · 390px</span><iframe title="Mobile preview" src={src} /></div>}
      </div>
    </>
  );
}

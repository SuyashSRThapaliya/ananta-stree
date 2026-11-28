"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createTopicAction } from "../../actions";

export function NewTopic() {
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  const router = useRouter();
  return (
    <form className="ed-row" onSubmit={async (e) => {
      e.preventDefault();
      const r = await createTopicAction(name);
      if (!r.ok) return setErr(r.error);
      setName(""); setErr(""); router.refresh();
    }}>
      <input aria-label="New topic name" placeholder="New topic name" value={name} onChange={(e) => setName(e.target.value)} />
      <button className="ed-btn primary" type="submit" disabled={!name.trim()}>Add topic</button>
      {err && <span className="ed-error">{err}</span>}
    </form>
  );
}

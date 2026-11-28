"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { runJobsNowAction } from "../../actions";

export function RunJobs() {
  const [msg, setMsg] = useState("");
  const router = useRouter();
  return (
    <p className="ed-row">
      <button type="button" className="ed-btn" onClick={async () => {
        setMsg("Running…");
        const r = await runJobsNowAction();
        setMsg(r.ok ? `Done: ${r.sent} email(s) sent, ${r.published} scheduled post(s) processed.` : r.error);
        router.refresh();
      }}>Process queue now</button>
      <span className="ed-help" role="status">{msg || "The background worker does this automatically."}</span>
    </p>
  );
}

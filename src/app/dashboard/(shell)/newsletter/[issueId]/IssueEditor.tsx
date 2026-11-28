"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { retryFailedAction, sendIssueAction, sendTestAction, updateIssueAction } from "../../../actions";

export function IssueEditor(p: {
  issueId: string; status: string; subject: string; intro: string; subscriberCount: number; previewHtml: string; articleLive: boolean; hasFailures: boolean;
}) {
  const router = useRouter();
  const editable = p.status === "draft";
  const [subject, setSubject] = useState(p.subject);
  const [intro, setIntro] = useState(p.intro);
  const [testTo, setTestTo] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const changed = subject !== p.subject || intro !== p.intro;

  const saveDraft = async () => {
    const r = await updateIssueAction(p.issueId, subject, intro);
    setMsg(r.ok ? { ok: true, text: "Saved. The preview below has been updated." } : { ok: false, text: r.error });
    if (r.ok) router.refresh();
    return r.ok;
  };

  return (
    <div className="issue-grid">
      <section className="dash-card">
        <h2>Message</h2>
        <label className="ed-field"><span className="ed-field-label">Subject line</span>
          <input value={subject} onChange={(e) => setSubject(e.target.value)} disabled={!editable} data-testid="issue-subject" /></label>
        <label className="ed-field"><span className="ed-field-label">Short personal introduction</span>
          <span className="ed-help">A few sentences on why you wrote this post. The email also includes the title and a link to read it.</span>
          <textarea rows={7} value={intro} onChange={(e) => setIntro(e.target.value)} disabled={!editable} data-testid="issue-intro" /></label>
        {editable && <button type="button" className="ed-btn" disabled={!changed} onClick={saveDraft}>Save message</button>}

        <h3>Send a test</h3>
        <div className="ed-row">
          <input type="email" aria-label="Test address" placeholder="you@example.com" value={testTo} onChange={(e) => setTestTo(e.target.value)} data-testid="test-to" />
          <button type="button" className="ed-btn" data-testid="send-test" onClick={async () => {
            if (changed && !(await saveDraft())) return;
            const r = await sendTestAction(p.issueId, testTo);
            setMsg(r.ok ? { ok: true, text: `Test sent to ${testTo}. It is not counted as a delivery.` } : { ok: false, text: r.error });
          }}>Send test</button>
        </div>

        {editable && (
          <div className="send-box">
            <h3>Send to subscribers</h3>
            <p>This will email <strong>{p.subscriberCount}</strong> confirmed subscriber{p.subscriberCount === 1 ? "" : "s"}, once. It can&rsquo;t be undone or sent again.</p>
            {!p.articleLive && <p className="ed-error">Publish the post before sending.</p>}
            {!confirming ? (
              <button type="button" className="ed-publish" disabled={!p.articleLive || p.subscriberCount === 0} onClick={() => setConfirming(true)} data-testid="send-newsletter">Send newsletter…</button>
            ) : (
              <div className="ed-row">
                <button type="button" className="ed-publish" data-testid="confirm-send" onClick={async () => {
                  if (changed && !(await saveDraft())) return;
                  const r = await sendIssueAction(p.issueId);
                  setConfirming(false);
                  setMsg(r.ok ? { ok: true, text: "Queued. Sending continues in the background, even if you close this page." } : { ok: false, text: r.error });
                  router.refresh();
                }}>Yes, send to {p.subscriberCount} subscriber{p.subscriberCount === 1 ? "" : "s"}</button>
                <button type="button" className="ed-btn ghost" onClick={() => setConfirming(false)}>Cancel</button>
              </div>
            )}
          </div>
        )}
        {p.hasFailures && (
          <button type="button" className="ed-btn" onClick={async () => { const r = await retryFailedAction(p.issueId); setMsg(r.ok ? { ok: true, text: "Retrying failed deliveries." } : { ok: false, text: r.error }); router.refresh(); }}>
            Retry failed deliveries
          </button>
        )}
        {msg && <p className={msg.ok ? "ed-ok" : "ed-error"} role="status" data-testid="issue-msg">{msg.text}</p>}
      </section>
      <section className="dash-card">
        <h2>Email preview</h2>
        <iframe title="Email preview" className="email-preview" sandbox="" srcDoc={p.previewHtml} />
      </section>
    </div>
  );
}

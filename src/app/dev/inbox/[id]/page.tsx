import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { devEmails } from "@/lib/db/schema";
import { devInboxAllowed } from "@/lib/dev-inbox";
import "../../../dashboard/dashboard.css";

export default async function Message({ params }: { params: Promise<{ id: string }> }) {
  if (!(await devInboxAllowed())) notFound();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [m] = await db.select().from(devEmails).where(eq(devEmails.id, id));
  if (!m) notFound();
  const links = [...m.html.matchAll(/href="([^"]+)"/g)].map((x) => x[1].replace(/&amp;/g, "&"));
  return (
    <main className="dash-content dev-inbox" id="main">
      <p><Link href="/dev/inbox">← Inbox</Link></p>
      <h1>{m.subject}</h1>
      <p className="dash-help">To: <span data-testid="mail-to">{m.to}</span> · {m.createdAt.toLocaleString()}</p>
      {Object.keys(m.headers).length > 0 && <pre className="dev-headers">{Object.entries(m.headers).map(([k, v]) => `${k}: ${v}`).join("\n")}</pre>}
      <h2>Links in this email</h2>
      <ul data-testid="mail-links">{links.map((l) => <li key={l}><a href={l}>{l}</a></li>)}</ul>
      <iframe title="Email body" className="email-preview" sandbox="" srcDoc={m.html} />
      <details><summary>Plain-text version</summary><pre>{m.text}</pre></details>
    </main>
  );
}

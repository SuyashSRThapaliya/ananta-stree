import Link from "next/link";
import { notFound } from "next/navigation";
import { desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { devEmails } from "@/lib/db/schema";
import { devInboxAllowed } from "@/lib/dev-inbox";
import "../../dashboard/dashboard.css";

export const metadata = { title: "Development inbox", robots: { index: false } };

/** Local inbox for development. Exists only when EMAIL_TRANSPORT=dev. */
export default async function Inbox() {
  if (!(await devInboxAllowed())) notFound();
  const rows = await db.select({ id: devEmails.id, to: devEmails.to, subject: devEmails.subject, createdAt: devEmails.createdAt })
    .from(devEmails).orderBy(desc(devEmails.createdAt)).limit(200);
  return (
    <main className="dash-content dev-inbox" id="main">
      <h1>Development inbox</h1>
      <p className="dash-help">Every email the site sends while EMAIL_TRANSPORT=dev lands here instead of a real mailbox. Nothing leaves this computer.</p>
      {rows.length === 0 ? <p>No emails yet.</p> : (
        <table className="dash-table">
          <thead><tr><th scope="col">To</th><th scope="col">Subject</th><th scope="col">Received</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}><td>{r.to}</td><th scope="row"><Link href={`/dev/inbox/${r.id}`}>{r.subject}</Link></th><td>{r.createdAt.toLocaleString()}</td></tr>
          ))}</tbody>
        </table>
      )}
    </main>
  );
}

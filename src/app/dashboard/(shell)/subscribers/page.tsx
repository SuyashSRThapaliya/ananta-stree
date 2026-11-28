import { count, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { subscribers } from "@/lib/db/schema";
import { getSettings } from "@/lib/settings";
import { removeSubscriberAction } from "../../actions";

const LABEL: Record<string, string> = { pending: "Awaiting confirmation", confirmed: "Confirmed", unsubscribed: "Unsubscribed", bounced: "Bounced", complained: "Marked as spam" };

export default async function Subscribers() {
  const s = await getSettings();
  const [rows, counts] = await Promise.all([
    db.select().from(subscribers).orderBy(desc(subscribers.createdAt)).limit(1000),
    db.select({ status: subscribers.status, n: count() }).from(subscribers).groupBy(subscribers.status),
  ]);
  const c = Object.fromEntries(counts.map((r) => [r.status, Number(r.n)]));
  const fmt = (d: Date | null) => (d ? new Intl.DateTimeFormat("en-US", { timeZone: s.timezone, dateStyle: "medium" }).format(d) : "");
  void eq;
  return (
    <>
      <div className="dash-head"><h1>Subscribers</h1><span className="dash-stat"><strong>{c.confirmed ?? 0}</strong> confirmed · {c.pending ?? 0} pending · {c.unsubscribed ?? 0} unsubscribed</span></div>
      <p className="dash-help">Only confirmed subscribers receive newsletters. Bounced and spam-reported addresses are excluded automatically. Deleting an address removes it and its delivery history.</p>
      <section className="dash-card">
        {rows.length === 0 ? <p className="dash-help">No subscribers yet.</p> : (
          <table className="dash-table">
            <thead><tr><th scope="col">Email</th><th scope="col">Status</th><th scope="col">Joined</th><th scope="col">Confirmed</th><th scope="col"><span className="visually-hidden">Actions</span></th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}>
                <th scope="row">{r.email}</th><td>{LABEL[r.status] ?? r.status}</td><td>{fmt(r.createdAt)}</td><td>{fmt(r.confirmedAt)}</td>
                <td><form action={removeSubscriberAction}><input type="hidden" name="id" value={r.id} /><button className="ed-btn ghost danger" type="submit">Delete</button></form></td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </section>
    </>
  );
}

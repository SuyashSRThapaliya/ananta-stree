import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { deliveries, emailEvents, subscribers } from "@/lib/db/schema";
import { verifySvix } from "@/lib/webhooks";
import { log } from "@/lib/log";

type ResendEvent = { type: string; data?: { email_id?: string; bounce?: { type?: string } } };

export async function POST(req: Request) {
  const raw = await req.text();
  const secret = process.env.RESEND_WEBHOOK_SECRET ?? "";
  if (!verifySvix(raw, req.headers, secret)) return new Response("Invalid signature", { status: 401 });

  let ev: ResendEvent;
  try { ev = JSON.parse(raw); } catch { return new Response("Bad JSON", { status: 400 }); }
  const eventId = req.headers.get("svix-id")!;
  const messageId = ev.data?.email_id ?? null;

  // Idempotent: the provider may deliver the same event more than once.
  const inserted = await db.insert(emailEvents).values({ providerEventId: eventId, type: ev.type, providerMessageId: messageId })
    .onConflictDoNothing().returning({ id: emailEvents.id });
  if (!inserted.length || !messageId) return Response.json({ ok: true });

  const [d] = await db.select().from(deliveries).where(eq(deliveries.providerMessageId, messageId)).limit(1);
  if (!d) return Response.json({ ok: true });

  if (ev.type === "email.bounced") {
    const permanent = (ev.data?.bounce?.type ?? "Permanent").toLowerCase() !== "transient";
    await db.update(deliveries).set({ status: "bounced", lastError: `Bounce (${ev.data?.bounce?.type ?? "unknown"})` }).where(eq(deliveries.id, d.id));
    if (permanent) await db.update(subscribers).set({ status: "bounced" }).where(eq(subscribers.id, d.subscriberId));
    await log("warn", "webhook", `Delivery ${d.id} bounced`);
  } else if (ev.type === "email.complained") {
    await db.update(deliveries).set({ status: "complained" }).where(eq(deliveries.id, d.id));
    await db.update(subscribers).set({ status: "complained" }).where(eq(subscribers.id, d.subscriberId));
    await log("warn", "webhook", `Delivery ${d.id} received a spam complaint; address suppressed`);
  } else if (ev.type === "email.failed") {
    await db.update(deliveries).set({ status: "failed", lastError: "Provider reported failure" }).where(eq(deliveries.id, d.id));
  }
  return Response.json({ ok: true });
}

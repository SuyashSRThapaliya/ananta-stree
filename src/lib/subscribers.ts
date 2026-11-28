import { createHash, randomBytes } from "node:crypto";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "./db";
import { confirmationTokens, subscribers } from "./db/schema";
import { sendEmail } from "./email/transport";
import { confirmationEmail } from "./email/templates";
import { getSettings } from "./settings";
import { log } from "./log";

const CONFIRM_TTL_MS = 48 * 60 * 60 * 1000;
const RESEND_COOLDOWN_MS = 2 * 60 * 1000;

export const token = (bytes = 32) => randomBytes(bytes).toString("base64url");
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

export function normalizeEmail(input: string): string | null {
  const e = input.trim().toLowerCase();
  if (e.length > 254 || !/^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}$/.test(e)) return null;
  return e;
}

/**
 * Start (or restart) double opt-in. The response is identical whatever the address's
 * state, so the form can't be used to discover who is subscribed.
 */
export async function requestSubscription(rawEmail: string): Promise<"ok" | "invalid"> {
  const email = normalizeEmail(rawEmail);
  if (!email) return "invalid";

  const [row] = await db.insert(subscribers).values({ email, unsubscribeToken: token() })
    .onConflictDoUpdate({ target: subscribers.email, set: { email: sql`excluded.email` } })
    .returning();

  if (row.status === "confirmed") return "ok"; // already subscribed: nothing to send
  if (row.status === "bounced" || row.status === "complained") return "ok"; // provider says don't mail
  if (row.lastConfirmationSentAt && Date.now() - row.lastConfirmationSentAt.getTime() < RESEND_COOLDOWN_MS) return "ok";

  if (row.status === "unsubscribed") {
    await db.update(subscribers).set({ status: "pending", unsubscribedAt: null }).where(eq(subscribers.id, row.id));
  }
  const t = token();
  await db.insert(confirmationTokens).values({ subscriberId: row.id, tokenHash: hashToken(t), expiresAt: new Date(Date.now() + CONFIRM_TTL_MS) });
  await db.update(subscribers).set({ lastConfirmationSentAt: new Date() }).where(eq(subscribers.id, row.id));

  const s = await getSettings();
  const site = (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const mail = confirmationEmail({ publication: s.publicationName, confirmUrl: `${site}/subscribe/confirm?token=${t}`, siteUrl: site });
  try {
    await sendEmail({ to: email, ...mail });
  } catch (e) {
    await log("error", "subscribe", `Confirmation email failed: ${(e as Error).message}`);
  }
  return "ok";
}

export type ConfirmState = "confirmed" | "already" | "expired" | "invalid";

export async function confirmSubscription(t: string): Promise<ConfirmState> {
  if (!t || t.length > 200) return "invalid";
  const [ct] = await db.select().from(confirmationTokens).where(eq(confirmationTokens.tokenHash, hashToken(t))).limit(1);
  if (!ct) return "invalid";
  const [sub] = await db.select().from(subscribers).where(eq(subscribers.id, ct.subscriberId));
  if (!sub) return "invalid";
  if (ct.usedAt || sub.status === "confirmed") return sub.status === "confirmed" ? "already" : "invalid";
  if (ct.expiresAt < new Date()) return "expired";
  const updated = await db.update(confirmationTokens).set({ usedAt: new Date() })
    .where(and(eq(confirmationTokens.id, ct.id), isNull(confirmationTokens.usedAt))).returning({ id: confirmationTokens.id });
  if (!updated.length) return "already";
  await db.update(subscribers).set({ status: "confirmed", confirmedAt: new Date(), unsubscribedAt: null }).where(eq(subscribers.id, sub.id));
  return "confirmed";
}

export async function findByUnsubscribeToken(t: string) {
  if (!t || t.length > 100) return null;
  const [s] = await db.select({ id: subscribers.id, status: subscribers.status }).from(subscribers).where(eq(subscribers.unsubscribeToken, t)).limit(1);
  return s ?? null;
}

export async function unsubscribe(t: string): Promise<boolean> {
  const s = await findByUnsubscribeToken(t);
  if (!s) return false;
  if (s.status !== "unsubscribed") {
    await db.update(subscribers).set({ status: "unsubscribed", unsubscribedAt: new Date() }).where(eq(subscribers.id, s.id));
    await log("info", "subscribe", "A subscriber unsubscribed");
  }
  return true;
}

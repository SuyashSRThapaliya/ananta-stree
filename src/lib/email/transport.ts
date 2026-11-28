import nodemailer from "nodemailer";
import { db } from "../db";
import { devEmails } from "../db/schema";

export type OutgoingEmail = {
  to: string;
  subject: string;
  html: string;
  text: string;
  headers?: Record<string, string>;
  /** Same key => the provider sends at most once (Resend honours this for 24 hours). */
  idempotencyKey?: string;
};

export type SendResult = { id: string; duplicate?: boolean };

export class PermanentSendError extends Error {}

async function sendDev(m: OutgoingEmail): Promise<SendResult> {
  if (process.env.DEV_EMAIL_FAIL_FOR && m.to.includes(process.env.DEV_EMAIL_FAIL_FOR)) {
    throw new Error("Simulated provider failure (DEV_EMAIL_FAIL_FOR)");
  }
  const rows = await db.insert(devEmails).values({
    idempotencyKey: m.idempotencyKey ?? null, to: m.to, subject: m.subject, html: m.html, text: m.text, headers: m.headers ?? {},
  }).onConflictDoNothing({ target: devEmails.idempotencyKey }).returning({ id: devEmails.id });
  if (!rows.length) return { id: `dev-dup-${m.idempotencyKey}`, duplicate: true };
  return { id: `dev-${rows[0].id}` };
}

let smtp: ReturnType<typeof nodemailer.createTransport> | null = null;
async function sendSmtp(m: OutgoingEmail): Promise<SendResult> {
  smtp ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST ?? "localhost",
    port: Number(process.env.SMTP_PORT ?? 1025),
    secure: process.env.SMTP_SECURE === "true",
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
  const info = await smtp.sendMail({
    from: process.env.EMAIL_FROM, replyTo: process.env.EMAIL_REPLY_TO || undefined,
    to: m.to, subject: m.subject, html: m.html, text: m.text, headers: m.headers,
  });
  return { id: info.messageId };
}

async function sendResend(m: OutgoingEmail): Promise<SendResult> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      ...(m.idempotencyKey ? { "Idempotency-Key": m.idempotencyKey } : {}),
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM, to: [m.to], subject: m.subject, html: m.html, text: m.text,
      reply_to: process.env.EMAIL_REPLY_TO || undefined, headers: m.headers,
    }),
  });
  const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string; name?: string };
  if (res.ok && body.id) return { id: body.id };
  const msg = `Resend ${res.status}: ${body.name ?? ""} ${body.message ?? ""}`.trim();
  if (res.status === 422 || res.status === 403 || res.status === 400) throw new PermanentSendError(msg);
  throw new Error(msg);
}

export async function sendEmail(m: OutgoingEmail): Promise<SendResult> {
  const t = process.env.EMAIL_TRANSPORT ?? "dev";
  if (t === "resend") return sendResend(m);
  if (t === "smtp") return sendSmtp(m);
  return sendDev(m);
}

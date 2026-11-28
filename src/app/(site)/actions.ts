"use server";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { stories } from "@/lib/db/schema";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { normalizeEmail, requestSubscription, unsubscribe } from "@/lib/subscribers";
import { log } from "@/lib/log";

export type FormState = { status: "idle" | "ok" | "error"; message: string };

export async function subscribeAction(_prev: FormState, form: FormData): Promise<FormState> {
  if (String(form.get("company") ?? "")) return { status: "ok", message: "Check your inbox for a confirmation link." }; // honeypot
  const normalized = normalizeEmail(String(form.get("email") ?? ""));
  if (!normalized) return { status: "error", message: "Please enter a valid email address." };
  const ip = clientIp(await headers());
  if (!(await rateLimit(`sub-ip:${ip}`, 8, 600)) || !(await rateLimit(`sub-email:${normalized}`, 4, 3600))) {
    return { status: "error", message: "Too many attempts. Please wait a few minutes and try again." };
  }
  await requestSubscription(normalized);
  return { status: "ok", message: "Almost there! Check your inbox for a confirmation link (it expires in 48 hours)." };
}

export async function unsubscribeAction(form: FormData) {
  const ip = clientIp(await headers());
  if (!(await rateLimit(`unsub-ip:${ip}`, 30, 600))) return;
  await unsubscribe(String(form.get("token") ?? ""));
}

export async function submitStoryAction(_prev: FormState, form: FormData): Promise<FormState> {
  if (String(form.get("company") ?? "")) return { status: "ok", message: "Thank you for sharing." }; // honeypot
  const name = String(form.get("name") ?? "").trim();
  const email = normalizeEmail(String(form.get("email") ?? ""));
  const title = String(form.get("title") ?? "").trim();
  const content = String(form.get("content") ?? "").trim();
  if (!name || !title || !content) return { status: "error", message: "All fields are required to submit your story." };
  if (!email) return { status: "error", message: "Please enter a valid email address." };
  if (content.length < 40) return { status: "error", message: "Please share a little more of your story." };
  if (name.length > 80 || title.length > 160 || content.length > 10000) return { status: "error", message: "Your story is a bit too long. Please shorten it and try again." };
  const ip = clientIp(await headers());
  if (!(await rateLimit(`story-ip:${ip}`, 5, 3600))) return { status: "error", message: "Too many submissions. Please try again later." };
  await db.insert(stories).values({ title, content, authorName: name, authorEmail: email });
  await log("info", "stories", "A new community story was submitted for review");
  return { status: "ok", message: "Thank you for sharing. Your story will be reviewed and published soon." };
}

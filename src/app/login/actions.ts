"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export async function signInAction(_prev: { error: string }, form: FormData) {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };
  try {
    await auth.api.signInEmail({ body: { email, password }, headers: await headers() });
  } catch (e) {
    const status = (e as { statusCode?: number; status?: string }).statusCode;
    if (status === 429) return { error: "Too many attempts. Wait a minute and try again." };
    return { error: "That email and password don't match." };
  }
  redirect("/dashboard");
}

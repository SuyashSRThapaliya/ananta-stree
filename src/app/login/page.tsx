import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getOwner } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { LoginForm } from "./LoginForm";
import "@fontsource/inter/400.css";
import "@fontsource/inter/600.css";
import "@fontsource/playfair-display/500.css";
import "../dashboard/dashboard.css";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function Login() {
  if (await getOwner()) redirect("/dashboard");
  const s = await getSettings();
  return (
    <main className="login" id="main">
      <div className="login-card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/logo-256.png" alt="" width={56} height={56} style={{ borderRadius: "50%" }} />
        <h1>Sign in</h1>
        <p>to the {s.publicationName} dashboard</p>
        <LoginForm />
      </div>
    </main>
  );
}

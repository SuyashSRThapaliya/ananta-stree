import type { Metadata } from "next";
import Link from "next/link";
import SimplePage from "@/components/ananta/SimplePage";
import NewsletterForm from "@/components/ananta/NewsletterForm";

export const metadata: Metadata = { title: "Subscribe", robots: { index: false } };

const STATES: Record<string, { title: string; body: string }> = {
  confirmed: { title: "Welcome to our circle! 🌸", body: "Your subscription is confirmed. You'll receive new articles and stories in your inbox." },
  already: { title: "You're already subscribed", body: "This email address was confirmed earlier, so there's nothing more to do." },
  expired: { title: "That link has expired", body: "Confirmation links last 48 hours. Enter your email below and we'll send a fresh one." },
  invalid: { title: "That link didn't work", body: "It may have been copied incompletely. Enter your email below to get a new one." },
};

export default async function Subscribe({ searchParams }: { searchParams: Promise<{ state?: string }> }) {
  const st = STATES[(await searchParams).state ?? ""] ?? { title: "Join Our Circle", body: "Subscribe to receive new articles, wellness tips, and stories directly to your inbox." };
  return (
    <SimplePage title={st.title} intro={st.body}>
      <p>We&apos;ll send a confirmation link first. You&apos;re only subscribed after you click it, and every email has a one-click unsubscribe link. See our <Link href="/privacy">privacy policy</Link>.</p>
      <div className="not-prose max-w-md"><NewsletterForm /></div>
    </SimplePage>
  );
}

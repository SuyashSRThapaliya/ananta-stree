import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import SimplePage from "@/components/ananta/SimplePage";
import { findByUnsubscribeToken } from "@/lib/subscribers";
import { unsubscribeAction } from "../../actions";

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false } };

export default async function Unsubscribe({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ done?: string }> }) {
  const { token } = await params;
  const { done } = await searchParams;
  const sub = await findByUnsubscribeToken(token);
  async function act(form: FormData) {
    "use server";
    await unsubscribeAction(form);
    redirect(`/unsubscribe/${token}?done=1`);
  }
  if (!sub) return <SimplePage title="This link isn't valid" intro="Please use the unsubscribe link from your most recent email." />;
  if (sub.status === "unsubscribed" || done) {
    return <SimplePage title="You've been unsubscribed" intro={<>You won&apos;t receive any more emails. Changed your mind? <Link href="/subscribe" className="text-primary underline">Subscribe again</Link>.</>} />;
  }
  return (
    <SimplePage title="Unsubscribe" intro="Click the button to stop receiving emails.">
      <form action={act} className="text-center">
        <input type="hidden" name="token" value={token} />
        <button type="submit" className="btn-primary">Unsubscribe me</button>
      </form>
    </SimplePage>
  );
}

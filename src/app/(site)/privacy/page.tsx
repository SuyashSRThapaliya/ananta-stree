import type { Metadata } from "next";
import SimplePage from "@/components/ananta/SimplePage";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Privacy Policy", alternates: { canonical: "/privacy" } };

export default async function Privacy() {
  const s = await getSettings();
  const transport = process.env.EMAIL_TRANSPORT ?? "dev";
  const provider = transport === "resend" ? "a transactional email service (Resend)"
    : /gmail|google/i.test(process.env.SMTP_HOST ?? "") ? "our Gmail account (Google)" : "our email provider";
  const auto = transport === "resend";
  const contact = s.contactEmail;
  return (
    <SimplePage title="Privacy Policy" intro="What this site collects, why, and how to remove it.">
      <h2>If you only read</h2>
      <p>You don&apos;t need an account to read anything here. The site sets no cookies for readers and uses no analytics, advertising or tracking scripts. Like any website, our hosting provider keeps short-lived technical logs (such as IP address and pages requested) to keep the service running and secure.</p>
      <h2>If you subscribe</h2>
      <p>We store your email address, whether your subscription is pending, confirmed or ended (with dates), a one-time confirmation code (stored scrambled) that expires after 48 hours, a random unsubscribe code, and whether each email to you was sent{auto ? ", delivered, bounced or reported as spam" : ""}.</p>
      <p>Your address is used only to email you when something new is published. It is never sold or shared for marketing. Emails are delivered through {provider}, which processes your address only to deliver them. Our emails contain no tracking pixels or tracked links.</p>
      <h2>If you share a story</h2>
      <p>We store your name, email, story title and story. Your story and name appear publicly only if we approve it. Your email is never shown publicly; we use it only if we need to contact you about your story.</p>
      <h2>Abuse prevention</h2>
      <p>Our forms count recent attempts using a scrambled (hashed) form of your IP address. These counts expire within an hour.</p>
      <h2>Leaving or deleting your data</h2>
      <p>Every email has an unsubscribe link; one click stops all further emails.{auto ? " Addresses that bounce or report spam are excluded automatically." : ""} {contact ? <>To delete your address or a story entirely, email <a href={`mailto:${contact}`}>{contact}</a>.</> : <>To delete your address or a story entirely, reply to any of our emails.</>}</p>
    </SimplePage>
  );
}

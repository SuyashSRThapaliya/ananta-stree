import type { Metadata } from "next";
import SimplePage from "@/components/ananta/SimplePage";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Terms of Service", alternates: { canonical: "/terms" } };

export default async function Terms() {
  const s = await getSettings();
  return (
    <SimplePage title="Terms of Service" intro={`Simple terms for using ${s.publicationName}.`}>
      <h2>Not medical advice</h2>
      <p>Articles and community stories are shared for education and support. They are not a substitute for professional medical advice, diagnosis or treatment. Always seek the advice of a qualified health provider with questions about a medical condition.</p>
      <h2>Community stories</h2>
      <p>When you submit a story, you confirm it is your own and give us permission to publish it on this site, with light edits for length or clarity. We may decline to publish any submission. You can ask us to remove your story at any time.</p>
      <h2>Content</h2>
      <p>Unless stated otherwise, articles and images on this site belong to their authors. Please link to articles rather than copying them in full.</p>
      <h2>Changes</h2>
      <p>We may update these terms occasionally. Continued use of the site means you accept the current version.</p>
    </SimplePage>
  );
}

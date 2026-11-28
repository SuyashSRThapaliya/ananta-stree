import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { articles } from "@/lib/db/schema";
import { PreviewFrames } from "./PreviewFrames";

export const metadata = { title: "Preview" };

export default async function PreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [a] = await db.select({ id: articles.id, title: articles.title }).from(articles).where(eq(articles.id, id));
  if (!a) notFound();
  return (
    <div className="preview-shell">
      <header className="ed-top">
        <Link href={`/dashboard/posts/${id}`} className="ed-btn">← Back to editor</Link>
        <span className="preview-title">Preview: {a.title || "(Untitled)"}</span>
      </header>
      <PreviewFrames id={id} />
    </div>
  );
}

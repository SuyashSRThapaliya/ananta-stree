import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import "../../(site)/site.css";
import { db } from "@/lib/db";
import { articles } from "@/lib/db/schema";
import { requireOwnerPage } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { getPublicSummary, mediaForDoc, mediaInfo, publicCorrections, topicsForArticles } from "@/lib/articles";
import { toCards } from "@/lib/cards";
import { stripPrivate } from "@/lib/content/walk";
import ArticleView from "@/components/ananta/ArticleView";
import type { Doc } from "@/lib/content/types";

export const metadata: Metadata = { title: "Preview", robots: { index: false, follow: false } };

/** Owner-only preview of the working draft, exactly as readers would see it (without private notes). */
export default async function Preview({ params }: { params: Promise<{ id: string }> }) {
  await requireOwnerPage();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [a] = await db.select().from(articles).where(eq(articles.id, id));
  if (!a) notFound();
  const doc = stripPrivate(a.content as Doc);
  const [s, tmap, corr, related, media, featured] = await Promise.all([
    getSettings(), topicsForArticles([a.id]), publicCorrections(a.id), getPublicSummary(a.relatedArticleId), mediaForDoc(doc), mediaInfo(a.featuredMediaId),
  ]);
  return (
    <div className="min-h-screen bg-background">
      <div className="bg-[#7a4b00] text-white text-center text-sm py-2 px-4" role="note">
        Preview of your draft. Readers can&apos;t see this page{a.status === "published" ? " until you click Update" : ""}.
      </div>
      <main id="main">
        <ArticleView
          title={a.title || "(Untitled)"} description={a.description} doc={doc} category={a.category} author={a.authorName || s.authorName}
          publishedAt={a.publishedAt ?? new Date()} updatedAt={null} topics={tmap.get(a.id) ?? []} corrections={corr}
          featured={featured} media={media} related={related ? await toCards([related]) : []} url="#" timezone={s.timezone} layout={a.layout}
        />
      </main>
    </div>
  );
}

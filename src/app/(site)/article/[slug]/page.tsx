import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getPublicArticle, getPublicSummary, mediaForDoc, mediaInfo, publicCorrections, resolveRedirect, topicsForArticles } from "@/lib/articles";
import { latestCards, toCards } from "@/lib/cards";
import { getSettings } from "@/lib/settings";
import ArticleView from "@/components/ananta/ArticleView";
import type { Doc } from "@/lib/content/types";

type P = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  const a = await getPublicArticle(slug);
  if (a) return a;
  const target = await resolveRedirect(slug);
  if (target) permanentRedirect(`/article/${target}`);
  notFound();
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params;
  const a = await getPublicArticle(slug);
  if (!a) return {};
  const s = await getSettings();
  const img = await mediaInfo(a.publishedFeaturedMediaId);
  const imgUrl = img ? `/media/${img.id}/${img.variants.find((w) => w >= 1200) ?? img.variants[img.variants.length - 1]}.webp` : `/article/${slug}/opengraph-image`;
  const author = a.publishedAuthorName || s.authorName;
  return {
    title: a.publishedTitle!, description: a.publishedDescription || undefined,
    alternates: { canonical: `/article/${a.publishedSlug}` }, authors: [{ name: author }],
    openGraph: { type: "article", title: a.publishedTitle!, description: a.publishedDescription || undefined, url: `/article/${a.publishedSlug}`,
      publishedTime: a.publishedAt?.toISOString(), modifiedTime: a.publicUpdatedAt?.toISOString(), authors: [author], images: [{ url: imgUrl }] },
    twitter: { card: "summary_large_image", title: a.publishedTitle!, description: a.publishedDescription || undefined, images: [imgUrl] },
  };
}

export default async function ArticlePage({ params }: P) {
  const { slug } = await params;
  const a = await load(slug);
  const doc = a.publishedContent as Doc;
  const [s, tmap, corr, chosen, sameCat, media, featured] = await Promise.all([
    getSettings(), topicsForArticles([a.id]), publicCorrections(a.id), getPublicSummary(a.publishedRelatedArticleId),
    latestCards(4, { category: a.publishedCategory ?? undefined, excludeId: a.id }), mediaForDoc(doc), mediaInfo(a.publishedFeaturedMediaId),
  ]);
  const chosenCards = chosen ? await toCards([chosen]) : [];
  const related = [...chosenCards, ...sameCat.filter((c) => c.id !== chosen?.id)].slice(0, 3);
  const site = (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const author = a.publishedAuthorName || s.authorName;
  const jsonLd = {
    "@context": "https://schema.org", "@type": "Article", headline: a.publishedTitle, description: a.publishedDescription,
    datePublished: a.publishedAt?.toISOString(), dateModified: a.publicUpdatedAt?.toISOString(),
    author: { "@type": "Person", name: author }, publisher: { "@type": "Organization", name: s.publicationName },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <ArticleView
        title={a.publishedTitle!} description={a.publishedDescription ?? ""} doc={doc} category={a.publishedCategory ?? ""} author={author}
        publishedAt={a.publishedAt} updatedAt={a.publicUpdatedAt} topics={tmap.get(a.id) ?? []} corrections={corr}
        featured={featured} media={media} related={related} url={`${site}/article/${a.publishedSlug}`} timezone={s.timezone} layout={a.publishedLayout ?? "standard"}
      />
    </>
  );
}

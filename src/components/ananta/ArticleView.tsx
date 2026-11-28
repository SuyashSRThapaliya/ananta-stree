import Link from "next/link";
import { Clock, User, Calendar, ArrowLeft, Share2, Facebook, Twitter, Linkedin } from "lucide-react";
import FadeIn from "./FadeIn";
import RelatedArticles from "./RelatedArticles";
import { renderDoc, SourceList, type MediaInfo } from "@/components/article/Render";
import { categoryColor, categoryTitle } from "@/lib/categories";
import { plainText, readingMinutes } from "@/lib/content/walk";
import type { Doc } from "@/lib/content/types";
import type { CardArticle } from "./types";

export type ArticleViewProps = {
  title: string; description: string; doc: Doc; category: string; author: string;
  publishedAt: Date | null; updatedAt: Date | null; topics: { slug: string; name: string }[];
  corrections: { id: string; body: string; createdAt: Date }[];
  featured: MediaInfo | null; media: Map<string, MediaInfo>; related: CardArticle[];
  url: string; timezone: string; layout: string;
};

const fmt = (d: Date, tz: string) => new Intl.DateTimeFormat("en-US", { timeZone: tz, month: "long", day: "numeric", year: "numeric" }).format(d);

export default function ArticleView(p: ArticleViewProps) {
  const { body, cites } = renderDoc(p.doc, p.media);
  const minutes = readingMinutes(plainText(p.doc));
  const cat = categoryTitle(p.category);
  const enc = encodeURIComponent(p.url);
  const updated = p.updatedAt && p.publishedAt && p.updatedAt.getTime() - p.publishedAt.getTime() > 60 * 60 * 1000;
  const largest = p.featured?.variants[p.featured.variants.length - 1];
  const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const bodyStart = norm(plainText(p.doc).slice(0, 400));
  const lead = p.description && !bodyStart.startsWith(norm(p.description.replace(/…$/, "")).slice(0, 60)) ? p.description : "";
  return (
    <>
      <section className="pt-32 pb-16 hero-gradient">
        <div className="container mx-auto px-4">
          <FadeIn className="max-w-3xl mx-auto">
            {cat && (
              <Link href={p.category === "philosophy" ? "/philosophy" : `/category/${p.category}`} className="inline-flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors mb-8 no-print">
                <ArrowLeft className="h-4 w-4" />Back to {cat}
              </Link>
            )}
            {cat && <div><span className={`inline-block px-4 py-1.5 rounded-full text-sm font-medium mb-4 ${categoryColor(p.category)}`}>{cat}</span></div>}
            <h1 className="font-heading text-4xl md:text-5xl font-semibold mb-6 leading-tight">{p.title}</h1>
            <div className="flex flex-wrap items-center gap-4 text-muted-foreground">
              <div className="flex items-center gap-2"><User className="h-4 w-4" aria-hidden="true" /><span>{p.author}</span></div>
              {p.publishedAt && (
                <div className="flex items-center gap-2"><Calendar className="h-4 w-4" aria-hidden="true" />
                  <time dateTime={p.publishedAt.toISOString()}>{fmt(p.publishedAt, p.timezone)}</time></div>
              )}
              <div className="flex items-center gap-2"><Clock className="h-4 w-4" aria-hidden="true" /><span>{minutes} min read</span></div>
              {updated && <span className="text-sm">Updated {fmt(p.updatedAt!, p.timezone)}</span>}
            </div>
            {p.corrections.length > 0 && (
              <p className="mt-6 text-sm bg-card/70 rounded-2xl px-4 py-3 border-l-4 border-primary">
                This article has been corrected. <a href="#corrections" className="text-primary underline">See the correction{p.corrections.length > 1 ? "s" : ""}</a>.
              </p>
            )}
          </FadeIn>
        </div>
      </section>

      <section className="py-8 bg-background">
        <div className="container mx-auto px-4">
          <FadeIn y={0} delay={0.2} className="max-w-4xl mx-auto">
            <div className="aspect-[16/9] rounded-3xl bg-gradient-to-br from-sage-light to-lavender-light flex items-center justify-center overflow-hidden shadow-card">
              {p.featured ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/media/${p.featured.id}/${p.featured.variants.find((w) => w >= 960) ?? largest}.webp`}
                  srcSet={p.featured.variants.map((w) => `/media/${p.featured!.id}/${w}.webp ${w}w`).join(", ")}
                  sizes="(max-width: 900px) 100vw, 900px" width={p.featured.width} height={p.featured.height}
                  alt="" fetchPriority="high" className="w-full h-full object-cover" />
              ) : (
                <span className="font-heading text-6xl text-sage-foreground/30">{cat}</span>
              )}
            </div>
          </FadeIn>
        </div>
      </section>

      <section className="py-12 bg-background">
        <div className="container mx-auto px-4">
          <article className={`max-w-3xl mx-auto ${p.layout === "literary" ? "text-[1.15rem]" : ""}`}>
            {lead && <p className="text-xl text-muted-foreground leading-relaxed mb-8 font-medium">{lead}</p>}
            <div className="as-prose">{body}</div>

            {cites.length > 0 && (
              <div className="as-sources mt-12 pt-8 border-t border-border">
                <SourceList cites={cites} />
              </div>
            )}

            {p.corrections.length > 0 && (
              <section id="corrections" className="mt-10 pt-6 border-t border-border scroll-mt-24" aria-labelledby="corrections-heading">
                <h2 id="corrections-heading" className="font-heading text-2xl font-semibold mb-4">Corrections</h2>
                <ul className="space-y-3 text-muted-foreground">
                  {p.corrections.map((c) => (
                    <li key={c.id}><strong className="text-foreground"><time dateTime={c.createdAt.toISOString()}>{fmt(c.createdAt, p.timezone)}</time>:</strong> {c.body}</li>
                  ))}
                </ul>
              </section>
            )}

            {p.topics.length > 0 && (
              <div className="mt-12 pt-8 border-t border-border">
                <div className="flex flex-wrap gap-2">
                  {p.topics.map((t) => (
                    <Link key={t.slug} href={`/${p.category === "philosophy" ? "philosophy" : p.category ? `category/${p.category}` : "articles"}?topic=${t.slug}#articles`}
                      className="px-3 py-1.5 bg-muted rounded-full text-sm text-muted-foreground hover:bg-primary/10 transition-colors">
                      #{t.name}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-8 flex items-center gap-4 no-print">
              <span className="flex items-center gap-2 text-muted-foreground"><Share2 className="h-4 w-4" aria-hidden="true" />Share:</span>
              <div className="flex gap-2">
                <a href={`https://www.facebook.com/sharer/sharer.php?u=${enc}`} target="_blank" rel="noopener noreferrer"
                  className="p-2 rounded-full bg-muted hover:bg-primary/10 transition-colors" aria-label="Share on Facebook"><Facebook className="h-4 w-4" /></a>
                <a href={`https://twitter.com/intent/tweet?url=${enc}&text=${encodeURIComponent(p.title)}`} target="_blank" rel="noopener noreferrer"
                  className="p-2 rounded-full bg-muted hover:bg-primary/10 transition-colors" aria-label="Share on Twitter"><Twitter className="h-4 w-4" /></a>
                <a href={`https://www.linkedin.com/sharing/share-offsite/?url=${enc}`} target="_blank" rel="noopener noreferrer"
                  className="p-2 rounded-full bg-muted hover:bg-primary/10 transition-colors" aria-label="Share on LinkedIn"><Linkedin className="h-4 w-4" /></a>
              </div>
            </div>
          </article>
        </div>
      </section>

      <RelatedArticles articles={p.related} categoryTitle={cat} />
    </>
  );
}

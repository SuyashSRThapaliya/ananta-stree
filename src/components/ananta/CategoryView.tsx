"use client";
import { useEffect, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Filter } from "lucide-react";
import ArticleCard from "./ArticleCard";
import type { CardArticle } from "./types";

export default function CategoryView({ title, description, articles, filters, hero }: {
  title: string; description: string; articles: CardArticle[]; filters: { slug: string; label: string }[]; hero?: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const requested = params.get("topic") ?? "all";
  const activeFilter = requested === "all" || filters.some((f) => f.slug === requested) ? requested : "all";

  // When arriving from a menu sub-item, bring the filtered posts into view.
  useEffect(() => {
    if (activeFilter !== "all" || window.location.hash === "#articles") {
      document.getElementById("articles")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [activeFilter]);

  const filtered = useMemo(
    () => (activeFilter === "all" ? articles : articles.filter((a) => a.topics.some((t) => t.slug === activeFilter))),
    [activeFilter, articles],
  );

  const choose = (slug: string) => {
    const q = new URLSearchParams(params.toString());
    if (slug === "all") q.delete("topic"); else q.set("topic", slug);
    const qs = q.toString();
    router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
  };

  const btn = (active: boolean) =>
    `px-4 py-2 rounded-full text-sm font-medium transition-colors whitespace-nowrap ${
      active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-primary/10"
    }`;

  return (
    <>
      {hero ?? (
        <section className="pt-32 pb-16 hero-gradient">
          <div className="container mx-auto px-4">
            <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }} className="max-w-3xl mx-auto text-center">
              <h1 className="font-heading text-5xl md:text-6xl font-semibold mb-6">{title}</h1>
              <p className="text-xl text-muted-foreground">{description}</p>
            </motion.div>
          </div>
        </section>
      )}

      <section id="articles" className="py-8 bg-background border-b border-border scroll-mt-24">
        <div className="container mx-auto px-4">
          <div className="flex items-center gap-4 overflow-x-auto pb-2" role="group" aria-label="Filter articles">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Filter className="h-4 w-4" />
              <span className="text-sm font-medium">Filter:</span>
            </div>
            <button type="button" onClick={() => choose("all")} className={btn(activeFilter === "all")} aria-pressed={activeFilter === "all"}>All</button>
            {filters.map((f) => (
              <button key={f.slug} type="button" onClick={() => choose(f.slug)} className={btn(activeFilter === f.slug)} aria-pressed={activeFilter === f.slug}>
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 bg-background">
        <div className="container mx-auto px-4">
          <p className="sr-only" role="status">{filtered.length} article{filtered.length === 1 ? "" : "s"} shown</p>
          {filtered.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {filtered.map((article, index) => <ArticleCard key={article.id} article={article} index={index} />)}
            </div>
          ) : (
            <div className="text-center py-16">
              <p className="text-muted-foreground">
                {articles.length === 0 ? "New articles are coming soon." : "No articles found for this filter."}
              </p>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

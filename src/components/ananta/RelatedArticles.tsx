"use client";
import { motion } from "framer-motion";
import ArticleCard from "./ArticleCard";
import type { CardArticle } from "./types";

export default function RelatedArticles({ articles, categoryTitle }: { articles: CardArticle[]; categoryTitle: string }) {
  if (!articles.length) return null;
  return (
    <section className="py-24 hero-gradient no-print">
      <div className="container mx-auto px-4">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.6 }} className="text-center mb-12">
          <h2 className="font-heading text-3xl md:text-4xl font-semibold mb-4">Related Articles</h2>
          {categoryTitle && <p className="text-muted-foreground">Continue exploring more from {categoryTitle}</p>}
        </motion.div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-5xl mx-auto">
          {articles.map((a, i) => <ArticleCard key={a.id} article={a} index={i} />)}
        </div>
      </div>
    </section>
  );
}

"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import ArticleCard from "./ArticleCard";
import type { CardArticle } from "./types";

export default function FeaturedArticles({ articles }: { articles: CardArticle[] }) {
  return (
    <section className="py-24 bg-background">
      <div className="container mx-auto px-4">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.6 }} className="text-center mb-16">
          <h2 className="font-heading text-4xl md:text-5xl font-semibold mb-4">Stories &amp; Insights</h2>
          <p className="text-muted-foreground max-w-xl mx-auto">
            Discover evidence-based wellness content and lived experiences shared by women in our community.
          </p>
        </motion.div>

        {articles.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {articles.map((article, index) => <ArticleCard key={article.id} article={article} index={index} />)}
          </div>
        ) : (
          <p className="text-center text-muted-foreground">New articles are on their way. Join our circle below to hear when they arrive.</p>
        )}

        {articles.length > 0 && (
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.6, delay: 0.3 }} className="text-center mt-12">
            <Link href="/articles" className="inline-flex items-center gap-2 text-primary font-medium hover:gap-3 transition-all">
              View All Articles<ArrowRight className="h-5 w-5" />
            </Link>
          </motion.div>
        )}
      </div>
    </section>
  );
}

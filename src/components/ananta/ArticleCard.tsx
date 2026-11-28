"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import { Clock, ArrowRight } from "lucide-react";
import { categoryColor, categoryTitle } from "@/lib/categories";
import { imgSrc, imgSrcSet, type CardArticle } from "./types";

export default function ArticleCard({ article, index = 0 }: { article: CardArticle; index?: number }) {
  const cat = categoryTitle(article.category);
  return (
    <motion.article
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.6, delay: Math.min(index, 6) * 0.1 }}
      className="group"
    >
      <Link href={`/article/${article.slug}`}>
        <div className="floating-card overflow-hidden">
          <div className="aspect-[16/10] bg-gradient-to-br from-sage-light to-lavender-light relative overflow-hidden">
            {article.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={imgSrc(article.image, 640)} srcSet={imgSrcSet(article.image)} sizes="(max-width: 768px) 100vw, 400px"
                alt="" width={article.image.width} height={article.image.height} loading="lazy"
                className="absolute inset-0 w-full h-full object-cover" />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="font-heading text-4xl text-sage-foreground/30">{cat}</span>
              </div>
            )}
            <motion.div className="absolute inset-0 bg-primary/5" initial={{ opacity: 0 }} whileHover={{ opacity: 1 }} transition={{ duration: 0.3 }} />
          </div>

          <div className="p-6">
            {cat && (
              <span className={`inline-block px-3 py-1 text-xs font-medium rounded-full mb-3 ${categoryColor(article.category)}`}>{cat}</span>
            )}
            <h3 className="font-heading text-xl font-semibold mb-3 group-hover:text-primary transition-colors line-clamp-2">{article.title}</h3>
            <p className="text-muted-foreground text-sm mb-4 line-clamp-2">{article.excerpt}</p>
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span className="font-medium">{article.author}</span>
              <div className="flex items-center gap-1">
                <Clock className="h-4 w-4" />
                <span>{article.readTime} min read</span>
              </div>
            </div>
            <div className="mt-4 flex items-center text-primary font-medium text-sm group-hover:gap-2 transition-all">
              <span>Read More</span>
              <ArrowRight className="h-4 w-4 ml-1 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>
        </div>
      </Link>
    </motion.article>
  );
}

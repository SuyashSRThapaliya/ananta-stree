"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Search, X } from "lucide-react";
import { categoryColor, categoryTitle } from "@/lib/categories";
import type { CardArticle } from "./types";

export default function SearchOverlay({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CardArticle[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (isOpen) setTimeout(() => inputRef.current?.focus(), 50); }, [isOpen]);

  useEffect(() => {
    const q = query.trim();
    if (!q) { setResults([]); return; }
    setLoading(true);
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        if (res.ok) setResults((await res.json()).items);
      } catch { /* aborted or offline */ }
      finally { setLoading(false); }
    }, 250);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [query]);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => { if (e.key === "Escape") handleClose(); };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  });

  const handleClose = () => { setQuery(""); setResults([]); onClose(); };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}
          className="search-overlay flex flex-col overflow-y-auto" role="dialog" aria-modal="true" aria-label="Search">
          <div className="container mx-auto px-4 py-6 flex justify-end">
            <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.95 }} onClick={handleClose}
              className="p-3 rounded-full bg-muted hover:bg-primary/10 transition-colors" aria-label="Close search">
              <X className="h-6 w-6" />
            </motion.button>
          </div>
          <div className="flex-1 container mx-auto px-4 flex flex-col items-center pt-12 md:pt-20">
            <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.1 }} className="w-full max-w-2xl">
              <div className="relative">
                <Search className="absolute left-6 top-1/2 transform -translate-y-1/2 h-6 w-6 text-muted-foreground" />
                <input ref={inputRef} type="search" aria-label="Search articles" placeholder="Search articles, topics, categories..."
                  value={query} onChange={(e) => setQuery(e.target.value)}
                  className="w-full pl-16 pr-6 py-5 text-lg md:text-xl bg-card rounded-2xl border-2 border-border focus:border-primary focus:outline-none transition-colors shadow-card" />
              </div>
            </motion.div>
            <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2 }} className="w-full max-w-2xl mt-8 pb-12">
              {query.trim().length > 0 && !loading && (
                <p className="text-muted-foreground mb-4" role="status">
                  {results.length} {results.length === 1 ? "result" : "results"} for &ldquo;{query}&rdquo;
                </p>
              )}
              <div className="space-y-4">
                {results.map((article, index) => (
                  <motion.div key={article.id} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.05 * index }}>
                    <Link href={`/article/${article.slug}`} onClick={handleClose} className="block floating-card p-5 hover:bg-muted/30">
                      <div className="flex-1">
                        {categoryTitle(article.category) && (
                          <span className={`inline-block px-3 py-1 text-xs font-medium rounded-full mb-2 ${categoryColor(article.category)}`}>{categoryTitle(article.category)}</span>
                        )}
                        <h3 className="font-heading text-lg font-semibold mb-2">{article.title}</h3>
                        <p className="text-sm text-muted-foreground line-clamp-2">{article.excerpt}</p>
                        <div className="mt-3 flex items-center text-xs text-muted-foreground">
                          <span>{article.author}</span><span className="mx-2">•</span><span>{article.readTime} min read</span>
                        </div>
                      </div>
                    </Link>
                  </motion.div>
                ))}
              </div>
              {query.trim().length > 0 && !loading && results.length === 0 && (
                <div className="text-center py-12"><p className="text-muted-foreground">No results found. Try a different search term.</p></div>
              )}
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

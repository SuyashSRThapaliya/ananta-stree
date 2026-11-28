"use client";
import { motion } from "framer-motion";
import { Instagram } from "lucide-react";
import type { CardImage } from "./types";

/** "About the Author" section shown at the top of the About page. Content comes from Dashboard → Settings. */
export default function AboutAuthor({ name, title, photo, instagramUrl, children }: {
  name: string; title: string; photo: CardImage | null; instagramUrl: string; children: React.ReactNode;
}) {
  const initials = name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  // Serve a sharp copy on high-density (phone/retina) screens: the browser picks from every stored size.
  const src = photo ? `/media/${photo.id}/${photo.variants.find((w) => w >= 960) ?? photo.variants[photo.variants.length - 1]}.webp` : null;
  const srcSet = photo ? photo.variants.map((w) => `/media/${photo.id}/${w}.webp ${w}w`).join(", ") : undefined;
  return (
    <section id="author" className="pt-32 pb-20 hero-gradient scroll-mt-24" aria-labelledby="author-heading">
      <div className="container mx-auto px-4">
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }} className="text-center mb-12">
          <h2 id="author-heading" className="font-heading text-4xl md:text-5xl font-semibold">
            About the <span className="text-primary">Author</span>
          </h2>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15 }}
          className="max-w-5xl mx-auto grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-10 items-center">
          <div className="mx-auto w-full max-w-xs">
            {src ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={src} srcSet={srcSet} sizes="(min-width: 768px) 320px, 80vw" alt={`Photo of ${name}`} width={photo!.width} height={photo!.height}
                className="w-full aspect-[4/5] object-cover rounded-3xl shadow-card" />
            ) : (
              <div className="w-full aspect-[4/5] rounded-3xl shadow-card bg-gradient-to-br from-blush-light to-lavender-light flex items-center justify-center">
                <span className="font-heading text-6xl text-primary/60">{initials}</span>
              </div>
            )}
          </div>
          <div className="floating-card hover:!translate-y-0 p-8 md:p-10">
            <h3 className="font-heading text-3xl font-semibold">{name}</h3>
            {title && <p className="text-primary font-medium mt-1">{title}</p>}
            <div className="as-prose mt-6 text-base md:text-lg">{children}</div>
            {instagramUrl && (
              <a href={instagramUrl} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-2 mt-6 text-muted-foreground hover:text-primary transition-colors">
                <Instagram className="h-5 w-5" /> Follow along on Instagram
              </a>
            )}
          </div>
        </motion.div>
      </div>
    </section>
  );
}

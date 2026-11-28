"use client";
import { motion } from "framer-motion";
import type { CardStory } from "./types";

export default function StoryCard({ story, index = 0, full = false }: { story: CardStory; index?: number; full?: boolean }) {
  const formatDate = (d: string) => new Date(d).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  const long = story.content.length > 250;
  return (
    <motion.article
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5, delay: Math.min(index, 6) * 0.1 }}
      className="masonry-item"
    >
      <div className="floating-card p-6 relative">
        <div className="pt-1">
          <h3 className="font-heading text-lg font-semibold mb-3">{story.title}</h3>
          {full || !long ? (
            <div className="text-muted-foreground text-sm leading-relaxed mb-4 space-y-3">
              {story.content.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}
            </div>
          ) : (
            <details className="mb-4 group/story">
              <summary className="list-none cursor-pointer text-muted-foreground text-sm leading-relaxed">
                <span className="group-open/story:hidden">{story.content.substring(0, 250)}… <span className="text-primary font-medium">Read more</span></span>
                <span className="hidden group-open/story:inline text-primary font-medium">Show less</span>
              </summary>
              <div className="text-muted-foreground text-sm leading-relaxed mt-2 space-y-3">
                {story.content.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}
              </div>
            </details>
          )}
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-foreground">{story.authorName}</span>
            <span className="text-muted-foreground">{formatDate(story.date)}</span>
          </div>
        </div>
      </div>
    </motion.article>
  );
}

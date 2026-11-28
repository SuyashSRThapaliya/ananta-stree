"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import StoryCard from "./StoryCard";
import type { CardStory } from "./types";

export default function CommunitySection({ stories }: { stories: CardStory[] }) {
  return (
    <section className="py-24 bg-background">
      <div className="container mx-auto px-4">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.6 }} className="text-center mb-16">
          <h2 className="font-heading text-4xl md:text-5xl font-semibold mb-4">Voices of Strength</h2>
          <p className="text-muted-foreground max-w-xl mx-auto">
            Real stories from real women. Your journey, your wisdom, shared to inspire others.
          </p>
        </motion.div>

        {stories.length > 0 && (
          <div className="masonry-grid max-w-5xl mx-auto">
            {stories.map((story, index) => <StoryCard key={story.id} story={story} index={index} />)}
          </div>
        )}

        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.6, delay: 0.3 }} className="text-center mt-12 space-y-4">
          <p className="text-muted-foreground">
            {stories.length > 0 ? "Have a story to share? Your experience could inspire countless others." : "Be the first to share your story. Your experience could inspire countless others."}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link href="/community#share" className="btn-primary flex items-center gap-2 group">
              Share Your Story<ArrowRight className="h-5 w-5 group-hover:translate-x-1 transition-transform" />
            </Link>
            {stories.length > 0 && <Link href="/community#stories" className="btn-secondary">View All Stories</Link>}
          </div>
        </motion.div>
      </div>
    </section>
  );
}

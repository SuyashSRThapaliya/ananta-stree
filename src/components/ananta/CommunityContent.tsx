"use client";
import { useActionState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { Send, Loader2, Check } from "lucide-react";
import StoryCard from "./StoryCard";
import { submitStoryAction, type FormState } from "@/app/(site)/actions";
import type { CardStory } from "./types";

const input = "w-full px-4 py-3 bg-background rounded-xl border-2 border-border focus:border-primary focus:outline-none transition-colors";

export default function CommunityContent({ stories }: { stories: CardStory[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(submitStoryAction, { status: "idle", message: "" });
  const formRef = useRef<HTMLFormElement>(null);
  const done = state.status === "ok";
  useEffect(() => { if (done) formRef.current?.reset(); }, [done]);

  return (
    <>
      <section className="pt-32 pb-16 hero-gradient relative overflow-hidden">
        <div className="container mx-auto px-4 relative z-10">
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }} className="max-w-3xl mx-auto text-center">
            <h1 className="font-heading text-5xl md:text-6xl font-semibold mb-6">
              Voices of <span className="text-primary">Strength</span>
            </h1>
            <p className="text-xl text-muted-foreground">
              Real stories from real women. Share your journey, inspire others, and be part of our growing sisterhood.
            </p>
          </motion.div>
        </div>
      </section>

      <section id="share" className="py-16 bg-background scroll-mt-24">
        <div className="container mx-auto px-4">
          <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.6 }} className="max-w-2xl mx-auto">
            <div className="floating-card p-8 md:p-10">
              <div className="text-center mb-8">
                <h2 className="font-heading text-2xl font-semibold mb-2">Share Your Story</h2>
                <p className="text-muted-foreground text-sm">Your experience could be the light someone needs. Submit your story below.</p>
              </div>

              <form ref={formRef} action={action} className="space-y-5" noValidate>
                <div className="grid md:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="name" className="block text-sm font-medium mb-2">Your Name</label>
                    <input type="text" id="name" name="name" placeholder="Jane D." maxLength={80} className={input} disabled={pending} required />
                  </div>
                  <div>
                    <label htmlFor="email" className="block text-sm font-medium mb-2">Email Address</label>
                    <input type="email" id="email" name="email" placeholder="jane@example.com" className={input} disabled={pending} required autoComplete="email" />
                  </div>
                </div>
                <div>
                  <label htmlFor="title" className="block text-sm font-medium mb-2">Story Title</label>
                  <input type="text" id="title" name="title" placeholder="Give your story a title..." maxLength={160} className={input} disabled={pending} required />
                </div>
                <div>
                  <label htmlFor="content" className="block text-sm font-medium mb-2">Your Story</label>
                  <textarea id="content" name="content" placeholder="Share your experience, your journey, your wisdom..." rows={6}
                    maxLength={10000} className={`${input} resize-none`} disabled={pending} required />
                </div>
                <div className="sr-only" aria-hidden="true">
                  <label htmlFor="company">Leave this empty</label>
                  <input id="company" name="company" tabIndex={-1} autoComplete="off" />
                </div>
                <p className="text-xs text-muted-foreground">
                  Your name and story are published only after review. Your email is never shown publicly.
                </p>
                <motion.button type="submit" disabled={pending}
                  whileHover={{ scale: !pending ? 1.02 : 1 }} whileTap={{ scale: !pending ? 0.98 : 1 }}
                  className={`w-full btn-primary flex items-center justify-center gap-2 ${done ? "bg-sage" : ""}`}>
                  {pending ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Sending" />
                    : done ? <>Story Submitted!<Check className="h-4 w-4" /></>
                    : <>Submit Your Story<Send className="h-4 w-4" /></>}
                </motion.button>
                <p role="status" aria-live="polite" className={`text-sm text-center ${state.status === "error" ? "text-destructive" : "text-muted-foreground"}`}>
                  {state.message}
                </p>
              </form>
            </div>
          </motion.div>
        </div>
      </section>

      <section id="stories" className="py-24 hero-gradient scroll-mt-24">
        <div className="container mx-auto px-4">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.6 }} className="text-center mb-16">
            <h2 className="font-heading text-4xl md:text-5xl font-semibold mb-4">Stories from Our Community</h2>
            <p className="text-muted-foreground max-w-xl mx-auto">Every story shared is a gift to someone who needs to hear it.</p>
          </motion.div>
          {stories.length > 0 ? (
            <div className="masonry-grid max-w-6xl mx-auto">
              {stories.map((story, index) => <StoryCard key={story.id} story={story} index={index} />)}
            </div>
          ) : (
            <p className="text-center text-muted-foreground">The first stories will appear here soon. Yours could be one of them.</p>
          )}
        </div>
      </section>
    </>
  );
}

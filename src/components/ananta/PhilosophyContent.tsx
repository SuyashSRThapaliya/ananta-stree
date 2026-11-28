"use client";
import Link from "next/link";
import { motion } from "framer-motion";

/** Edit the words here to change the Philosophy page. The ids must match the topic addresses used in the menu. */
const themes = [
  {
    id: "womanhood-society",
    title: "Womanhood & Society",
    description: "What does it mean to be a woman in a family, a culture, and a world that expects so much? Reflections on roles, expectations, stigma, and the quiet strength women carry.",
  },
  {
    id: "mind-body",
    title: "Mind & Body",
    description: "Our thoughts, emotions, and bodies are not separate. Essays on how hormones, feelings, and self-perception shape one another, and what it means to truly listen to yourself.",
  },
  {
    id: "science-belief",
    title: "Science & Belief",
    description: "Between research papers and our grandmothers' wisdom: how we weigh evidence, tradition, and personal experience when making choices about our health.",
  },
];

/** Introduction shown above the list of Philosophy articles. */
export default function PhilosophyIntro() {
  return (
    <>
      <section className="pt-32 pb-16 hero-gradient relative overflow-hidden">
        <div className="container mx-auto px-4 relative z-10">
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }} className="max-w-3xl mx-auto text-center">
            <h1 className="font-heading text-5xl md:text-6xl font-semibold mb-6">
              Thinking <span className="text-primary">Deeper</span>
            </h1>
            <p className="text-xl text-muted-foreground">
              Beyond the how-to: questions about what it means to live, feel, and know as a woman,
              explored through philosophy, lived experience, and science.
            </p>
          </motion.div>
        </div>
      </section>

      <section className="py-20 bg-background">
        <div className="container mx-auto px-4">
          <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
            {themes.map((t, index) => (
              <motion.div key={t.id} id={t.id} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
                transition={{ duration: 0.6, delay: index * 0.1 }} className="scroll-mt-28">
                <Link href={`/philosophy?topic=${t.id}#articles`} scroll={false} className="block floating-card p-8 h-full group">
                  <h2 className="font-heading text-2xl font-semibold mb-3 group-hover:text-primary transition-colors">{t.title}</h2>
                  <p className="text-muted-foreground text-sm leading-relaxed">{t.description}</p>
                  <span className="inline-block mt-4 text-primary text-sm font-medium">Read the articles →</span>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="pt-4 pb-2 bg-background">
        <div className="container mx-auto px-4 text-center">
          <h2 className="font-heading text-3xl md:text-4xl font-semibold">Philosophy Articles</h2>
        </div>
      </section>
    </>
  );
}

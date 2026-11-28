"use client";
import { motion } from "framer-motion";

export default function About({ afterAuthor = false }: { afterAuthor?: boolean }) {
  return (
    <>
        {/* Hero Section */}
        <section className={`${afterAuthor ? "pt-20" : "pt-32"} pb-16 hero-gradient relative overflow-hidden`}>
          {/* Decorative Elements */}
          <div className="absolute top-20 right-10 w-64 h-64 opacity-50">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/decorative-element.jpg" alt="" className="w-full h-full object-contain" />
          </div>
          
          <div className="container mx-auto px-4 relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
              className="max-w-3xl mx-auto text-center"
            >
              <h1 className="font-heading text-5xl md:text-6xl font-semibold mb-6">
                About <span className="text-primary">Ananta_Stree</span>
              </h1>
              <p className="text-xl text-muted-foreground">
                A safe place where you land to explore, understand, and celebrate the journey of being a female.
              </p>
            </motion.div>
          </div>
        </section>

        {/* Story Section */}
        <section id="story" className="py-24 bg-background">
          <div className="container mx-auto px-4">
            <div className="max-w-4xl mx-auto">
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
                className="floating-card p-8 md:p-12"
              >
                <h2 className="font-heading text-3xl md:text-4xl font-semibold mb-6 text-center">
                  Why Ananta_Stree?
                </h2>
                
                <div className="prose prose-lg max-w-none text-muted-foreground">
                  <p className="text-lg leading-relaxed mb-6">
                    <strong className="text-foreground">"Ananta"</strong> is a Sanskrit term that means <em>"infinite"</em>, and <strong className="text-foreground">"Stree"</strong> is a Sanskrit term for <em>"women"</em>. Together combined it becomes <strong className="text-primary">Infinite Women</strong>, which is a term that symbolizes the divinity of every woman—that they are infinite in terms of their energies and their responsibilities.
                  </p>
                  
                  <p className="text-lg leading-relaxed mb-6">
                    This blog honors that power and aims to inspire women to embrace their own strength. We believe every woman carries within her an infinite wellspring of wisdom, resilience, and grace. Our platform exists to help you connect with that power.
                  </p>

                  <div className="flex justify-center my-8">
                    <div className="w-24 h-1 bg-gradient-to-r from-primary via-lavender to-sage rounded-full" />
                  </div>

                  <p className="text-lg leading-relaxed text-center italic">
                    "Ananta_Stree is a space created by women, for women. It is a safe place where you land to explore, understand, and celebrate the journey of being a female."
                  </p>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* Mission & Vision Section */}
        <section id="mission" className="py-24 hero-gradient">
          <div className="container mx-auto px-4">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="text-center mb-16"
            >
              <h2 className="font-heading text-4xl md:text-5xl font-semibold mb-4">
                Our Mission & Vision
              </h2>
            </motion.div>

            <div className="grid md:grid-cols-2 gap-8 max-w-5xl mx-auto">
              {/* Mission */}
              <motion.div
                initial={{ opacity: 0, x: -30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
                className="floating-card p-8"
              >
                <h3 className="font-heading text-2xl font-semibold mb-4">Our Mission</h3>
                <p className="text-muted-foreground leading-relaxed">
                  This blog aims to spread awareness in two different ways: through <strong className="text-foreground">lived experiences</strong> and through <strong className="text-foreground">evidence-based research</strong>. The goal of this blog is to make education and awareness about women and their bodies accessible to all.
                </p>
              </motion.div>

              {/* Vision */}
              <motion.div
                initial={{ opacity: 0, x: 30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: 0.1 }}
                className="floating-card p-8"
              >
                <h3 className="font-heading text-2xl font-semibold mb-4">Our Vision</h3>
                <p className="text-muted-foreground leading-relaxed">
                  To create a world where every woman feels empowered with knowledge about her own body, supported by a community of understanding, and inspired to embrace her infinite potential.
                </p>
              </motion.div>
            </div>
          </div>
        </section>

        {/* Values Section */}
        <section className="py-24 bg-background">
          <div className="container mx-auto px-4">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="text-center mb-16"
            >
              <h2 className="font-heading text-4xl md:text-5xl font-semibold mb-4">
                Our Core Values
              </h2>
              <p className="text-muted-foreground max-w-xl mx-auto">
                These principles guide everything we do at Ananta_Stree.
              </p>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto">
              {[
                {
                  title: 'Compassion',
                  description: 'We approach every story and every woman with empathy and understanding.',
                  color: 'bg-blush-light',
                },
                {
                  title: 'Authenticity',
                  description: 'We share real experiences and evidence-based information, never sugar-coating the truth.',
                  color: 'bg-sage-light',
                },
                {
                  title: 'Empowerment',
                  description: 'We believe in providing tools and knowledge that help women make informed decisions.',
                  color: 'bg-lavender-light',
                },
              ].map((value, index) => (
                <motion.div
                  key={value.title}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                  className="floating-card p-8 text-center"
                >
                  <h3 className="font-heading text-xl font-semibold mb-3">{value.title}</h3>
                  <p className="text-muted-foreground text-sm">{value.description}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>
    </>
  );
}


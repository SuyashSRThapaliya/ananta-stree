"use client";
import { motion } from "framer-motion";

export default function Philosophy() {
  return (
    <>
        {/* Hero Section */}
        <section className="pt-32 pb-16 hero-gradient relative overflow-hidden">
          
          <div className="container mx-auto px-4 relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
              className="max-w-3xl mx-auto text-center"
            >
              <h1 className="font-heading text-5xl md:text-6xl font-semibold mb-6">
                Guided by <span className="text-primary">Purpose</span>
              </h1>
              <p className="text-xl text-muted-foreground">
                Our approach is rooted in the belief that every woman deserves access to holistic wellness knowledge.
              </p>
            </motion.div>
          </div>
        </section>

        {/* Outreach Programs */}
        <section id="outreach" className="py-24 bg-background">
          <div className="container mx-auto px-4">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="text-center mb-16"
            >
              <h2 className="font-heading text-4xl md:text-5xl font-semibold mb-4">
                Extending Our Reach
              </h2>
              <p className="text-muted-foreground max-w-xl mx-auto">
                We're committed to making wellness education accessible beyond digital boundaries.
              </p>
            </motion.div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-6xl mx-auto">
              {[
                {
                  title: 'Wellness Workshops',
                  description: 'Interactive sessions covering nutrition, mental health, and self-care practices tailored for women of all ages.',
                },
                {
                  title: 'Community Circles',
                  description: 'Safe spaces for women to share experiences, seek support, and build meaningful connections.',
                },
                {
                  title: 'Educational Resources',
                  description: 'Free downloadable guides, infographics, and tools to support your wellness journey.',
                },
              ].map((program, index) => (
                <motion.div
                  key={program.title}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                  className="floating-card p-8"
                >
                  <h3 className="font-heading text-xl font-semibold mb-3">{program.title}</h3>
                  <p className="text-muted-foreground text-sm leading-relaxed">{program.description}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* Our Approach */}
        <section id="approach" className="py-24 hero-gradient">
          <div className="container mx-auto px-4">
            <div className="max-w-4xl mx-auto">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6 }}
                className="text-center mb-12"
              >
                <h2 className="font-heading text-4xl md:text-5xl font-semibold mb-4">
                  Evidence Meets Experience
                </h2>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: 0.2 }}
                className="floating-card p-8 md:p-12"
              >
                <div className="grid md:grid-cols-2 gap-8">
                  <div>
                    <h3 className="font-heading text-2xl font-semibold mb-4">Evidence-Based Research</h3>
                    <p className="text-muted-foreground leading-relaxed">
                      Every piece of health information we share is backed by scientific research. We collaborate with healthcare professionals and reference peer-reviewed studies to ensure accuracy and reliability.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-heading text-2xl font-semibold mb-4">Lived Experiences</h3>
                    <p className="text-muted-foreground leading-relaxed">
                      We believe in the power of storytelling. Real experiences from real women provide context, relatability, and often insights that research alone cannot capture.
                    </p>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* Community Impact */}
        <section id="impact" className="py-24 bg-background">
          <div className="container mx-auto px-4">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="text-center mb-16"
            >
              <h2 className="font-heading text-4xl md:text-5xl font-semibold mb-4">
                Making a Difference
              </h2>
              <p className="text-muted-foreground max-w-xl mx-auto">
                Together, we're building a community that uplifts and empowers women everywhere.
              </p>
            </motion.div>
          </div>
        </section>
    </>
  );
}


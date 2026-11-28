"use client";
import { motion } from "framer-motion";

const areas = [
  { title: "Mental Health", description: "Mental health is the state of emotional and psychological well-being. It influences how we think, feel, and behave in daily activities." },
  { title: "Reproductive Health", description: "Understanding reproductive health is essential for making informed choices including menstrual health, menopause, and family planning." },
  { title: "Nutrition & Food", description: "A balanced diet comprising a variety of nutrients is essential for maintaining energy levels and supporting bodily functions." },
  { title: "Exercise & Yoga", description: "Both promote physical strength, flexibility, and mental clarity with significant impacts on overall health and well-being." },
];

export default function AreasSection() {
  return (
    <section className="py-24 hero-gradient">
      <div className="container mx-auto px-4">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.6 }} className="text-center mb-16">
          <h2 className="font-heading text-4xl md:text-5xl font-semibold mb-4">Holistic Wellness</h2>
          <p className="text-muted-foreground max-w-xl mx-auto">
            We approach women&apos;s health from every angle, honoring the connection between mind, body, and spirit.
          </p>
        </motion.div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {areas.map((area, index) => (
            <motion.div key={area.title} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
              transition={{ duration: 0.6, delay: index * 0.1 }} className="group">
              <div className="floating-card h-full p-6 text-center">
                <h3 className="font-heading text-xl font-semibold mb-3">{area.title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">{area.description}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

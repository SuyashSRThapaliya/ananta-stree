"use client";
import { motion } from "framer-motion";

/** Entrance animation from the original design, usable around server-rendered content. */
export default function FadeIn({ children, delay = 0, y = 30, className, inView = false }: {
  children: React.ReactNode; delay?: number; y?: number; className?: string; inView?: boolean;
}) {
  const anim = inView
    ? { whileInView: { opacity: 1, y: 0 }, viewport: { once: true } }
    : { animate: { opacity: 1, y: 0 } };
  return (
    <motion.div initial={{ opacity: 0, y }} {...anim} transition={{ duration: 0.7, delay }} className={className}>
      {children}
    </motion.div>
  );
}

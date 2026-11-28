"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import { Instagram, Mail } from "lucide-react";
import NewsletterForm from "./NewsletterForm";

export default function Footer({ name, tagline, instagramUrl, contactEmail }: { name: string; tagline: string; instagramUrl: string; contactEmail: string }) {
  const currentYear = new Date().getFullYear();
  const [first, ...rest] = name.split(/[\s_]+/);
  const footerLinks = {
    explore: [
      { label: "Home", href: "/" },
      { label: "About Us", href: "/about" },
      { label: "Philosophy", href: "/philosophy" },
      { label: "Community", href: "/community" },
    ],
    categories: [
      { label: "Nourish", href: "/category/nourish" },
      { label: "Soothe", href: "/category/soothe" },
      { label: "Love", href: "/category/love" },
    ],
    legal: [
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Terms of Service", href: "/terms" },
    ],
  };

  return (
    <footer className="bg-card border-t border-border">
      <div className="newsletter-section py-16">
        <div className="container mx-auto px-4 text-center">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.6 }}>
            <h3 className="font-heading text-3xl md:text-4xl font-semibold mb-4">Join Our Circle</h3>
            <p className="text-muted-foreground max-w-md mx-auto mb-8">
              Subscribe to receive weekly inspiration, wellness tips, and exclusive content directly to your inbox.
            </p>
            <div className="max-w-md mx-auto"><NewsletterForm /></div>
          </motion.div>
        </div>
      </div>

      <div className="py-12">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-12">
            <div className="lg:col-span-1">
              <Link href="/" className="inline-block mb-4">
                <span className="font-heading text-2xl font-semibold">
                  {first}{rest.length > 0 && <><span className="text-primary">_</span>{rest.join(" ")}</>}
                </span>
              </Link>
              <p className="text-muted-foreground text-sm mb-6">{tagline}</p>
              <div className="flex items-center space-x-3">
                {instagramUrl && (
                  <motion.a href={instagramUrl} target="_blank" rel="noopener noreferrer" whileHover={{ scale: 1.1, y: -2 }}
                    className="p-3 rounded-full bg-muted hover:bg-primary/10 transition-colors" aria-label="Instagram">
                    <Instagram className="h-5 w-5" />
                  </motion.a>
                )}
                {contactEmail && (
                  <motion.a href={`mailto:${contactEmail}`} whileHover={{ scale: 1.1, y: -2 }}
                    className="p-3 rounded-full bg-muted hover:bg-primary/10 transition-colors" aria-label="Email">
                    <Mail className="h-5 w-5" />
                  </motion.a>
                )}
              </div>
            </div>
            {([["Explore", footerLinks.explore], ["Categories", footerLinks.categories], ["Legal", footerLinks.legal]] as const).map(([title, links]) => (
              <div key={title}>
                <h4 className="font-heading text-lg font-semibold mb-4">{title}</h4>
                <ul className="space-y-3">
                  {links.map((link) => (
                    <li key={link.label}>
                      <Link href={link.href} className="text-muted-foreground hover:text-primary transition-colors">{link.label}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="mt-12 pt-8 border-t border-border flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">© {currentYear} {name.replace(/\s+/g, "_")}. All rights reserved.</p>
          </div>
        </div>
      </div>
    </footer>
  );
}

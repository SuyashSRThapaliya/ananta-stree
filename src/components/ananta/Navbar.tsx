"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Menu, X, Instagram, Mail, ChevronDown } from "lucide-react";
import SearchOverlay from "./SearchOverlay";
import { CATEGORIES, CATEGORY_MAP } from "@/lib/categories";

interface NavItem {
  label: string;
  href: string;
  children?: { label: string; href: string }[];
}

// Sub-items of a section open that section's page filtered to the sub-topic.
const navItems: NavItem[] = [
  { label: "Home", href: "/" },
  {
    label: "About",
    href: "/about",
    children: [
      { label: "Our Story", href: "/about#story" },
      { label: "Mission & Vision", href: "/about#mission" },
    ],
  },
  {
    // Philosophy has its own page; its sub-items open that page filtered to the topic.
    label: "Philosophy",
    href: "/philosophy",
    children: CATEGORY_MAP.philosophy.subs.map((s) => ({ label: s.label, href: `/philosophy?topic=${s.slug}#articles` })),
  },
  ...CATEGORIES.filter((c) => c.subs.length && c.slug !== "philosophy").map((c) => ({
    label: c.title,
    href: `/category/${c.slug}`,
    children: c.subs.map((s) => ({ label: s.label, href: `/category/${c.slug}?topic=${s.slug}#articles` })),
  })),
];

export default function Navbar({ name, instagramUrl, contactEmail }: { name: string; instagramUrl: string; contactEmail: string }) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [first, ...rest] = name.split(/[\s_]+/);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 50);
    handleScroll();
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    setIsMobileMenuOpen(false);
    setActiveDropdown(null);
  }, [pathname, searchParams]);

  return (
    <>
      <motion.nav
        className={`fixed top-0 left-0 right-0 z-40 transition-all duration-500 ${isScrolled || isMobileMenuOpen ? "glass-nav py-3" : "bg-transparent py-5"}`}
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        aria-label="Main"
      >
        <div className="container mx-auto px-4 lg:px-8">
          <div className="flex items-center justify-between">
            <Link href="/" className="flex items-center space-x-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/logo-256.png"
                alt={`${name} logo`}
                width={64}
                height={64}
                className="h-12 w-12 object-contain object-center md:h-16 md:w-16 rounded-full overflow-hidden flex items-center justify-center shadow-md group-hover:shadow-lg transition-shadow"
              />
              <motion.span className="font-heading text-2xl md:text-3xl font-semibold text-foreground" whileHover={{ scale: 1.02 }}>
                {first}
                {rest.length > 0 && <><span className="text-primary"> </span>{rest.join(" ")}</>}
              </motion.span>
            </Link>

            <div className="hidden lg:flex items-center space-x-1">
              {navItems.map((item) => (
                <div
                  key={item.label}
                  className="relative"
                  onMouseEnter={() => item.children && setActiveDropdown(item.label)}
                  onMouseLeave={() => setActiveDropdown(null)}
                  onFocus={() => item.children && setActiveDropdown(item.label)}
                  onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setActiveDropdown(null); }}
                >
                  <Link
                    href={item.href}
                    aria-haspopup={item.children ? "true" : undefined}
                    aria-expanded={item.children ? activeDropdown === item.label : undefined}
                    className={`flex items-center px-4 py-2 text-sm font-medium transition-colors duration-300 rounded-full hover:bg-primary/10 ${
                      pathname === item.href ? "text-primary" : "text-foreground"
                    }`}
                  >
                    {item.label}
                    {item.children && (
                      <ChevronDown
                        className="ml-1 h-4 w-4 transition-transform duration-300"
                        style={{ transform: activeDropdown === item.label ? "rotate(180deg)" : "rotate(0)" }}
                      />
                    )}
                  </Link>

                  <AnimatePresence>
                    {item.children && activeDropdown === item.label && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 10 }}
                        transition={{ duration: 0.2 }}
                        className="absolute top-full left-0 mt-2 w-56 rounded-2xl bg-card shadow-card overflow-hidden"
                      >
                        <div className="py-2">
                          {item.children.map((child) => (
                            <Link
                              key={child.label}
                              href={child.href}
                              className="block px-4 py-3 text-sm text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
                            >
                              {child.label}
                            </Link>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))}
            </div>

            <div className="flex items-center space-x-2">
              <motion.button
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setIsSearchOpen(true)}
                className="p-2 rounded-full hover:bg-primary/10 transition-colors"
                aria-label="Search"
              >
                <Search className="h-5 w-5" />
              </motion.button>

              <div className="hidden md:flex items-center space-x-1">
                {instagramUrl && (
                  <motion.a href={instagramUrl} target="_blank" rel="noopener noreferrer" whileHover={{ scale: 1.1 }}
                    className="p-2 rounded-full hover:bg-primary/10 transition-colors" aria-label="Instagram">
                    <Instagram className="h-5 w-5" />
                  </motion.a>
                )}
                {contactEmail && (
                  <motion.a href={`mailto:${contactEmail}`} whileHover={{ scale: 1.1 }}
                    className="p-2 rounded-full hover:bg-primary/10 transition-colors" aria-label="Email">
                    <Mail className="h-5 w-5" />
                  </motion.a>
                )}
              </div>

              <Link href="/community" className="hidden md:block btn-primary text-sm">
                Let&apos;s Connect
              </Link>

              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="lg:hidden p-2 rounded-full hover:bg-primary/10 transition-colors"
                aria-label="Menu"
                aria-expanded={isMobileMenuOpen}
              >
                {isMobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
              </motion.button>
            </div>
          </div>
        </div>

        <AnimatePresence>
          {isMobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.3 }}
              className="lg:hidden bg-card border-t border-border mt-3 max-h-[80vh] overflow-y-auto"
            >
              <div className="container mx-auto px-4 py-6 space-y-2">
                {navItems.map((item) => (
                  <div key={item.label}>
                    <Link href={item.href} className="block py-3 text-lg font-medium hover:text-primary transition-colors">
                      {item.label}
                    </Link>
                    {item.children && (
                      <div className="pl-4 space-y-1">
                        {item.children.map((child) => (
                          <Link key={child.label} href={child.href} className="block py-2 text-muted-foreground hover:text-primary transition-colors">
                            {child.label}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                <div className="pt-4 flex items-center space-x-4">
                  {instagramUrl && (
                    <a href={instagramUrl} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary" aria-label="Instagram">
                      <Instagram className="h-6 w-6" />
                    </a>
                  )}
                  {contactEmail && (
                    <a href={`mailto:${contactEmail}`} className="text-muted-foreground hover:text-primary" aria-label="Email">
                      <Mail className="h-6 w-6" />
                    </a>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.nav>

      <SearchOverlay isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
    </>
  );
}

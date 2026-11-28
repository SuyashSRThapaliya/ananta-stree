/** The site's main sections. Sub-topics live in the database (topics.category) and are seeded by migration. */
export type CategoryKey = "nourish" | "soothe" | "love" | "philosophy";

export const CATEGORIES: {
  slug: CategoryKey; title: string; description: string; color: "sage" | "lavender" | "blush" | "peach";
  subs: { slug: string; label: string }[];
}[] = [
  {
    slug: "nourish", title: "Nourish", description: "Nutrition, recipes, and food wisdom for holistic wellness.", color: "sage",
    subs: [{ slug: "nutrition", label: "Nutrition" }, { slug: "recipes", label: "Recipes" }, { slug: "food-wellness", label: "Food & Wellness" }],
  },
  {
    slug: "soothe", title: "Soothe", description: "Yoga, PCOS management, and wellness practices for mind and body.", color: "lavender",
    subs: [{ slug: "yoga", label: "Yoga" }, { slug: "pcos", label: "PCOS Management" }, { slug: "wellness", label: "Wellness Practices" }],
  },
  {
    slug: "love", title: "Love", description: "Self-love, self-care, and personal growth for the modern woman.", color: "blush",
    subs: [{ slug: "self-love", label: "Self-Love" }, { slug: "self-care", label: "Self-Care" }, { slug: "growth", label: "Personal Growth" }],
  },
  {
    slug: "philosophy", title: "Philosophy",
    description: "Our approach is rooted in the belief that every woman deserves access to holistic wellness knowledge.", color: "peach",
    subs: [],
  },
];

export const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.slug, c])) as Record<CategoryKey, (typeof CATEGORIES)[number]>;
export const isCategory = (s: string): s is CategoryKey => s in CATEGORY_MAP;
export const categoryTitle = (s: string | null | undefined) => (s && isCategory(s) ? CATEGORY_MAP[s].title : "");

/** Tailwind classes for category tags, as in the original design. */
export function categoryColor(slug: string | null | undefined) {
  switch (slug) {
    case "nourish": return "bg-sage-light text-sage-foreground";
    case "soothe": return "bg-lavender-light text-lavender-foreground";
    case "love": return "bg-blush-light text-blush-foreground";
    case "philosophy": return "bg-peach-light text-peach-foreground";
    default: return "bg-muted text-muted-foreground";
  }
}

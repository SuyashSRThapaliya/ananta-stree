import { eq, inArray } from "drizzle-orm";
import { db } from "./db";
import { settings } from "./db/schema";
import type { Doc } from "./content/types";

export type SiteSettings = {
  publicationName: string;
  tagline: string;
  authorName: string;
  authorShortBio: string;
  timezone: string;
  featuredArticleId: string | null;
  instagramUrl: string;
  contactEmail: string;
  about: Doc;
  /** "About the Author" section at the top of the About page. */
  authorTitle: string;
  authorPhotoId: string | null;
  authorBio: Doc;
};

export const DEFAULT_SETTINGS: SiteSettings = {
  publicationName: "Ananta Stree",
  tagline: "A space created by women, for women. Celebrating the infinite power within every woman.",
  authorName: "Sneha Acharya",
  authorShortBio: "",
  timezone: "America/Chicago",
  featuredArticleId: null,
  instagramUrl: "https://www.instagram.com/ananta_stree/",
  contactEmail: "snehaacharya22@gmail.com",
  about: { type: "doc", content: [{ type: "paragraph" }] },
  authorTitle: "Founder & Writer",
  authorPhotoId: null,
  authorBio: { type: "doc", content: [{ type: "paragraph" }] },
};

const KEYS = Object.keys(DEFAULT_SETTINGS) as (keyof SiteSettings)[];

export async function getSettings(): Promise<SiteSettings> {
  const rows = await db.select().from(settings).where(inArray(settings.key, KEYS as string[]));
  const out = { ...DEFAULT_SETTINGS } as Record<string, unknown>;
  for (const r of rows) out[r.key] = r.value;
  return out as SiteSettings;
}

export async function setSetting<K extends keyof SiteSettings>(key: K, value: SiteSettings[K]) {
  await db
    .insert(settings)
    .values({ key, value: value as unknown as object, updatedAt: new Date() })
    .onConflictDoUpdate({ target: settings.key, set: { value: value as unknown as object, updatedAt: new Date() } });
}

export async function clearFeaturedIf(articleId: string) {
  const s = await getSettings();
  if (s.featuredArticleId === articleId) await setSetting("featuredArticleId", null);
}

export { eq };

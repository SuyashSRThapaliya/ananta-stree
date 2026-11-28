export type CardImage = { id: string; width: number; height: number; variants: number[] };
export type CardArticle = {
  id: string; slug: string; title: string; excerpt: string; category: string;
  author: string; readTime: number; publishedAt: string; topics: { slug: string; name: string }[]; image: CardImage | null;
};
export type CardStory = { id: string; title: string; content: string; authorName: string; date: string };

export const imgSrc = (m: CardImage, min = 960) => `/media/${m.id}/${m.variants.find((w) => w >= min) ?? m.variants[m.variants.length - 1]}.webp`;
export const imgSrcSet = (m: CardImage) => m.variants.map((w) => `/media/${m.id}/${w}.webp ${w}w`).join(", ");

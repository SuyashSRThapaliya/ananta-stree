import { notFound, permanentRedirect } from "next/navigation";
import { getPublicArticle, resolveRedirect } from "@/lib/articles";

/**
 * Old WordPress addresses (e.g. anantastree.blog/the-art-of-self-love/) redirect to the
 * matching article. Anything else at the top level is a normal 404.
 */
export default async function Legacy({ params }: { params: Promise<{ legacy: string }> }) {
  const raw = (await params).legacy;
  let slug = raw;
  try { slug = decodeURIComponent(raw); } catch { /* keep raw */ }
  slug = slug.toLowerCase().slice(0, 200);
  if (await getPublicArticle(slug)) permanentRedirect(`/article/${slug}`);
  const target = await resolveRedirect(slug);
  if (target) permanentRedirect(`/article/${target}`);
  notFound();
}

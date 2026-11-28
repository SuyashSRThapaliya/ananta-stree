import { listPublic } from "@/lib/articles";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);

export async function GET() {
  const s = await getSettings();
  const site = (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const { items } = await listPublic({ pageSize: 30 });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel>
<title>${esc(s.publicationName)}</title>
<link>${site}/</link>
<description>${esc(s.tagline)}</description>
<language>en</language>
<atom:link href="${site}/feed.xml" rel="self" type="application/rss+xml"/>
${items.map((e) => `<item>
<title>${esc(e.title)}</title>
<link>${site}/article/${e.slug}</link>
<guid isPermaLink="false">${e.id}</guid>
<pubDate>${e.publishedAt.toUTCString()}</pubDate>
<dc:creator>${esc(s.authorName)}</dc:creator>
<description>${esc(e.description ?? "")}</description>
</item>`).join("\n")}
</channel>
</rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=300" } });
}

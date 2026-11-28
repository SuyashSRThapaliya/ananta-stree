import "./load-env";
import { readFileSync, existsSync } from "node:fs";
import { XMLParser } from "fast-xml-parser";
import { eq, inArray } from "drizzle-orm";
import sharp from "sharp";
import { db, pool } from "../src/lib/db";
import { articles, articleTopics, slugRedirects, topics } from "../src/lib/db/schema";
import { ingestImage } from "../src/lib/media";
import { publishArticle, saveDraft, slugAvailable } from "../src/lib/editorial";
import { slugify } from "../src/lib/slug";
import { convertWordPressHtml, excerpt } from "../src/lib/wp-import/convert";
import { isCategory } from "../src/lib/categories";
import type { Doc, Node } from "../src/lib/content/types";

/**
 * Import posts and pages from a WordPress export (.xml) into this site.
 *
 *   npm run import:wordpress -- path/to/export.xml --dry-run   # show what would happen, change nothing
 *   npm run import:wordpress -- path/to/export.xml             # import for real
 *
 * Uses DATABASE_URL and the S3_* storage settings from the environment, so it writes to whichever
 * site those point at. Safe to run again: posts that were already imported are skipped.
 */
const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
const dryRun = args.includes("--dry-run");
const fakeImages = process.env.WP_IMPORT_FAKE_IMAGES === "1"; // for offline testing only
const mapFile = (() => { const i = args.indexOf("--map"); return i >= 0 ? args[i + 1] : "scripts/wordpress-map.json"; })();

if (!file || !existsSync(file)) {
  console.error("Usage: npm run import:wordpress -- <export.xml> [--dry-run] [--map scripts/wordpress-map.json]");
  process.exit(1);
}
type MapEntry = { category?: string; topics?: string[]; status?: "publish" | "draft"; skip?: boolean };
const map: Record<string, MapEntry> = existsSync(mapFile) ? JSON.parse(readFileSync(mapFile, "utf8")) : {};

const parser = new XMLParser({ ignoreAttributes: false, cdataPropName: "__cdata", textNodeName: "#text", parseTagValue: false, trimValues: false });
const xml = parser.parse(readFileSync(file, "utf8"));
const str = (v: unknown): string => {
  if (v == null) return "";
  if (typeof v === "string") return v;
  if (typeof v === "object" && v && "__cdata" in v) return String((v as { __cdata: unknown }).__cdata ?? "");
  if (typeof v === "object" && v && "#text" in v) return String((v as { "#text": unknown })["#text"] ?? "");
  return String(v);
};
const channel = xml.rss.channel;
const items: Record<string, unknown>[] = Array.isArray(channel.item) ? channel.item : [channel.item];

const decode = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };
const cleanTitle = (t: string) => t.replace(/\s+/g, " ").replace(/\s+([?!,:])(?![.])/g, "$1").trim();

async function download(url: string): Promise<Buffer> {
  if (fakeImages) {
    return sharp({ create: { width: 1200, height: 900, channels: 3, background: { r: 240, g: 214, b: 222 } } }).jpeg().toBuffer();
  }
  let lastErr: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": "AnantaStree-Importer/1.0" } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return Buffer.from(await res.arrayBuffer());
    } catch (e) { lastErr = e; await new Promise((r) => setTimeout(r, 1000 * attempt)); }
  }
  throw new Error(`Could not download ${url}: ${(lastErr as Error).message}`);
}

function replaceImages(node: Node, ids: Map<string, string>): Node | null {
  const out: Node = { ...node };
  const d = node.attrs?.data as Record<string, unknown> | undefined;
  if (node.type === "figure" && d) {
    const id = ids.get(String(d.mediaId));
    if (!id) return null;
    out.attrs = { data: { ...d, mediaId: id } };
  }
  if (node.type === "gallery" && d) {
    const images = ((d.images as Record<string, string>[]) ?? []).map((x) => ({ ...x, mediaId: ids.get(x.mediaId) ?? "" })).filter((x) => x.mediaId);
    if (!images.length) return null;
    out.attrs = { data: { ...d, images } };
  }
  if (node.content) out.content = node.content.map((c) => replaceImages(c, ids)).filter((x): x is Node => !!x);
  return out;
}

async function main() {
  console.log(`${dryRun ? "DRY RUN: nothing will be changed.\n" : ""}Reading ${file}`);
  const allTopics = await db.select().from(topics);
  const topicBySlug = new Map(allTopics.map((t) => [t.slug, t]));
  const author = str(channel["wp:author"]?.["wp:author_display_name"]);
  let imported = 0, skipped = 0, failedImages = 0;

  for (const it of items) {
    const type = str(it["wp:post_type"]);
    if (type !== "post" && type !== "page") continue;
    const id = str(it["wp:post_id"]);
    const title = cleanTitle(str(it.title));
    const entry = map[id] ?? {};
    const html = str(it["content:encoded"]);
    const wpStatus = str(it["wp:status"]);
    const conv = convertWordPressHtml(html);
    const label = `#${id} "${title}"`;

    if (entry.skip || !title || conv.words < 20 || !["publish", "draft"].includes(wpStatus)) {
      console.log(`  skip    ${label}${entry.skip ? "" : conv.words < 20 ? " (empty)" : ""}`);
      skipped++; continue;
    }
    const status = entry.status ?? (wpStatus === "publish" ? "publish" : "draft");
    const category = entry.category && isCategory(entry.category) ? entry.category : "philosophy";
    const wpSlug = decode(str(it["wp:post_name"])).toLowerCase();
    let slug = slugify(title) || `post-${id}`;

    // Already imported? (matched by its old WordPress address or its title)
    const [existing] = await db.select({ id: articles.id }).from(articles).where(eq(articles.title, title));
    const [redir] = wpSlug ? await db.select().from(slugRedirects).where(eq(slugRedirects.fromSlug, wpSlug)) : [];
    if (existing || redir) { console.log(`  exists  ${label}`); skipped++; continue; }

    const dateStr = str(it["wp:post_date_gmt"]);
    const date = dateStr && !dateStr.startsWith("0000") ? new Date(dateStr.replace(" ", "T") + "Z") : new Date();
    console.log(`  ${status === "publish" ? "publish" : "draft  "} ${label}\n          → /category/${category}${(entry.topics ?? []).length ? " · " + entry.topics!.join(", ") : ""} · ${conv.images.length} image(s) · ${conv.words} words${status === "publish" ? ` · dated ${date.toISOString().slice(0, 10)}` : ""}`);
    if (dryRun) { imported++; continue; }

    // Images: download from WordPress, store in this site's storage.
    const ids = new Map<string, string>();
    for (const [i, url] of conv.images.entries()) {
      try {
        const buf = await download(url);
        const name = decode(new URL(url).pathname.split("/").pop() ?? "image");
        const m = await ingestImage(buf, name);
        ids.set(`wpimg:${i}`, m.id);
        process.stdout.write(`          image ${i + 1}/${conv.images.length} ✓\r`);
      } catch (e) {
        failedImages++;
        console.log(`\n          ⚠ image ${i + 1} skipped: ${(e as Error).message}`);
      }
    }
    const doc = replaceImages(conv.doc as unknown as Node, ids) as unknown as Doc;
    const firstImage = ids.get("wpimg:0") ?? null;

    let n = 2;
    while (!(await slugAvailable(slug))) slug = `${slugify(title)}-${n++}`;
    const [row] = await db.insert(articles).values({
      slug, title, description: excerpt(conv.firstParagraph), content: doc, category,
      authorName: "", featuredMediaId: firstImage, createdAt: date, updatedAt: date,
    }).returning();
    const tIds = (entry.topics ?? []).map((t) => topicBySlug.get(t)?.id).filter((x): x is string => !!x);
    if (tIds.length) await db.insert(articleTopics).values(tIds.map((topicId) => ({ articleId: row.id, topicId })));
    await saveDraft(row.id, { content: doc }, row.version, "manual");
    if (status === "publish") await publishArticle(row.id, { at: date });
    // Old WordPress address keeps working: /old-slug → /article/new-slug
    if (wpSlug && wpSlug !== slug) {
      await db.insert(slugRedirects).values({ fromSlug: wpSlug, articleId: row.id }).onConflictDoNothing();
    }
    console.log(`          ✓ /article/${slug}${status === "publish" ? "" : " (draft)"}                `);
    imported++;
  }
  console.log(`\n${dryRun ? "Would import" : "Imported"} ${imported}, skipped ${skipped}${failedImages ? `, ${failedImages} image(s) could not be downloaded` : ""}.`);
  if (author) console.log(`WordPress author: ${author}. Posts show the site's default author name (Settings → Default author name).`);
  void inArray;
}

await main();
await pool().end();

import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "./db";
import { articles, media } from "./db/schema";
import { storage } from "./storage";
import { collectMediaIds } from "./content/walk";
import type { Doc } from "./content/types";

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const ALLOWED = new Set(["jpeg", "png", "webp", "gif", "avif", "svg", "tiff"]);
const WIDTHS = [480, 960, 1600, 2400];

export class UploadError extends Error {}

/** Validate an upload by decoding it, then store re-encoded WebP variants (metadata stripped). */
export async function ingestImage(buf: Buffer, originalName: string) {
  if (buf.length === 0) throw new UploadError("The file is empty.");
  if (buf.length > MAX_UPLOAD_BYTES) throw new UploadError("Images must be 15 MB or smaller.");
  let meta: Awaited<ReturnType<ReturnType<typeof sharp>["metadata"]>>;
  try { meta = await sharp(buf, { limitInputPixels: 80_000_000 }).metadata(); }
  catch { throw new UploadError("That file isn't an image this site can read. Use JPEG, PNG, WebP, GIF, AVIF or SVG."); }
  if (!meta.format || !ALLOWED.has(meta.format)) throw new UploadError("Unsupported image format.");

  const base = sharp(buf, { density: meta.format === "svg" ? 300 : undefined }).rotate();
  const { width: w0 = 0, height: h0 = 0 } = await base.clone().toBuffer({ resolveWithObject: true }).then((r) => r.info);
  if (!w0 || !h0) throw new UploadError("Could not read the image dimensions.");

  const widths = WIDTHS.filter((w) => w < w0);
  widths.push(Math.min(w0, 3200));
  const variants = [...new Set(widths)].sort((a, b) => a - b);
  const key = `images/${randomUUID()}`;
  for (const w of variants) {
    const out = await base.clone().resize({ width: w, withoutEnlargement: true })
      .flatten(meta.hasAlpha ? undefined : undefined).webp({ quality: 82 }).toBuffer();
    await storage().put(`${key}/${w}.webp`, out, "image/webp");
  }
  const maxW = Math.min(w0, 3200);
  const height = Math.round((h0 * maxW) / w0);
  const [row] = await db.insert(media).values({
    storageKey: key, originalName: originalName.slice(0, 200), mime: `image/${meta.format}`,
    width: maxW, height, bytes: buf.length, variants,
  }).returning();
  return row;
}

/** Recompute which media may be served publicly: only media used by currently public posts. */
export async function refreshMediaVisibility() {
  const rows = await db.select({ content: articles.publishedContent, featured: articles.publishedFeaturedMediaId })
    .from(articles).where(and(eq(articles.status, "published"), sql`${articles.publishedAt} <= now()`));
  const ids = new Set<string>();
  // Images used on the About page (author photo, images in the bio) are public too.
  const settingRows = await db.execute<{ v: string }>(sql`select value::text as v from settings where key in ('authorPhotoId', 'authorBio')`);
  for (const r of settingRows.rows) for (const m of r.v.matchAll(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g)) ids.add(m[0]);
  for (const r of rows) {
    if (r.featured) ids.add(r.featured);
    if (r.content) for (const id of collectMediaIds(r.content as Doc)) ids.add(id);
  }
  await db.update(media).set({ isPublic: false }).where(eq(media.isPublic, true));
  const list = [...ids].filter((x) => /^[0-9a-f-]{36}$/.test(x));
  if (list.length) await db.update(media).set({ isPublic: true }).where(inArray(media.id, list));
}

export async function getMediaMap(ids: string[]) {
  const list = [...new Set(ids)].filter((x) => /^[0-9a-f-]{36}$/.test(x));
  if (!list.length) return new Map<string, typeof media.$inferSelect>();
  const rows = await db.select().from(media).where(inArray(media.id, list));
  return new Map(rows.map((r) => [r.id, r]));
}

export { and, sql };

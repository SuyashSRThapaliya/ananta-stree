import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { media } from "@/lib/db/schema";
import { storage } from "@/lib/storage";
import { getOwner } from "@/lib/session";

const notFound = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

/** Serve image variants. Unpublished media is visible only to the signed-in owner. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string; file: string }> }) {
  const { id, file } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return notFound();
  const [row] = await db.select().from(media).where(eq(media.id, id)).limit(1);
  if (!row) return notFound();
  // "preview.webp" picks a mid-sized variant (used by the editor).
  const width = file === "preview.webp"
    ? (row.variants.find((w) => w >= 960) ?? row.variants[row.variants.length - 1])
    : Number(file.match(/^(\d{2,4})\.webp$/)?.[1]);
  if (!row.variants.includes(width)) return notFound();
  const m = [file, String(width)];

  let isPublic = row.isPublic;
  if (!isPublic) {
    // A scheduled post may have just gone live: check before refusing.
    const res = await db.execute<{ n: number }>(sql`
      select (select count(*)::int from articles where status = 'published' and published_at <= now()
      and (published_featured_media_id = ${id} or published_content::text like ${"%" + id + "%"})
      ) + (select count(*)::int from settings where key in ('authorPhotoId', 'authorBio') and value::text like ${"%" + id + "%"}) as n`);
    if (Number(res.rows[0].n) > 0) {
      isPublic = true;
      await db.update(media).set({ isPublic: true }).where(eq(media.id, id));
    }
  }
  if (!isPublic && !(await getOwner())) return notFound();

  const body = await storage().get(`${row.storageKey}/${m[1]}.webp`);
  if (!body) return notFound();
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": "image/webp",
      "Content-Length": String(body.length),
      "Cache-Control": isPublic ? "public, max-age=31536000, immutable" : "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

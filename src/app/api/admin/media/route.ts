import { desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { media } from "@/lib/db/schema";
import { ingestImage, MAX_UPLOAD_BYTES, UploadError } from "@/lib/media";
import { requireOwner, Unauthorized, unauthorizedResponse } from "@/lib/session";

export const maxDuration = 60;

async function guard() {
  try { await requireOwner(); return null; } catch (e) { if (e instanceof Unauthorized) return unauthorizedResponse(); throw e; }
}

export async function GET() {
  const denied = await guard(); if (denied) return denied;
  const items = await db.select({ id: media.id, width: media.width, height: media.height, originalName: media.originalName })
    .from(media).orderBy(desc(media.createdAt)).limit(100);
  return Response.json({ items }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  const denied = await guard(); if (denied) return denied;
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_UPLOAD_BYTES + 100_000) return Response.json({ error: "Images must be 15 MB or smaller." }, { status: 413 });
  let file: File | null = null;
  try { file = (await req.formData()).get("file") as File | null; } catch { /* fallthrough */ }
  if (!file || typeof file === "string") return Response.json({ error: "Choose an image to upload." }, { status: 400 });
  try {
    const row = await ingestImage(Buffer.from(await file.arrayBuffer()), file.name || "image");
    return Response.json({ id: row.id, width: row.width, height: row.height, originalName: row.originalName });
  } catch (e) {
    if (e instanceof UploadError) return Response.json({ error: e.message }, { status: 400 });
    console.error("Upload failed", (e as Error).message);
    return Response.json({ error: "The upload failed on the server. Your post is safe; please try again." }, { status: 500 });
  }
}

import { requireOwner, Unauthorized, unauthorizedResponse } from "@/lib/session";
import { EditorialError, saveDraft, type DraftPatch } from "@/lib/editorial";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try { await requireOwner(); } catch (e) { if (e instanceof Unauthorized) return unauthorizedResponse(); throw e; }
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return Response.json({ error: "Not found" }, { status: 404 });
  let body: { version?: number; patch?: DraftPatch; reason?: "autosave" | "manual" };
  try { body = await req.json(); } catch { return Response.json({ error: "Invalid request" }, { status: 400 }); }
  try {
    const r = await saveDraft(id, body.patch ?? {}, Number(body.version), body.reason === "manual" ? "manual" : "autosave");
    if (!r.ok) return Response.json({ conflict: true, version: r.version }, { status: 409 });
    return Response.json(r, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof EditorialError) return Response.json({ error: e.message }, { status: 400 });
    throw e;
  }
}

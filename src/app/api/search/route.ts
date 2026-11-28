import { listPublic } from "@/lib/articles";
import { toCards } from "@/lib/cards";
import { clientIp, rateLimit } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

/** Public search over published articles only. */
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 100);
  if (!q) return Response.json({ items: [] });
  if (!(await rateLimit(`search:${clientIp(req.headers)}`, 120, 60))) return Response.json({ items: [] }, { status: 429 });
  const { items } = await listPublic({ q, pageSize: 10 });
  return Response.json({ items: await toCards(items) }, { headers: { "Cache-Control": "no-store" } });
}

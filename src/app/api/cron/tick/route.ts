import { timingSafeEqual } from "node:crypto";
import { runDueJobs } from "@/lib/jobs";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

function authorized(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const got = req.headers.get("authorization") ?? "";
  const want = `Bearer ${secret}`;
  return secret.length >= 8 && got.length === want.length && timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

async function handle(req: Request) {
  if (!authorized(req)) return new Response("Unauthorized", { status: 401 });
  const result = await runDueJobs(45_000);
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}
export const GET = handle;
export const POST = handle;

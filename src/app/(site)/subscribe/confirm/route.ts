import { confirmSubscription } from "@/lib/subscribers";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const state = await confirmSubscription(url.searchParams.get("token") ?? "");
  const site = (process.env.SITE_URL ?? url.origin).replace(/\/$/, "");
  return Response.redirect(`${site}/subscribe?state=${state}`, 303);
}

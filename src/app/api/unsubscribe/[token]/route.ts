import { unsubscribe } from "@/lib/subscribers";

/** RFC 8058 one-click unsubscribe used by mail clients. */
export async function POST(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  await unsubscribe(token);
  return new Response("Unsubscribed", { status: 200 });
}

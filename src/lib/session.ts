import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";

export async function getOwner() {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user ?? null;
}

/** For pages: redirect to sign-in when there is no owner session. */
export async function requireOwnerPage() {
  const u = await getOwner();
  if (!u) redirect("/login");
  return u;
}

export class Unauthorized extends Error {}

/** For server actions and API routes: throw when not signed in. */
export async function requireOwner() {
  const u = await getOwner();
  if (!u) throw new Unauthorized("Not signed in");
  return u;
}

export function unauthorizedResponse() {
  return Response.json({ error: "Not signed in" }, { status: 401, headers: { "Cache-Control": "no-store" } });
}

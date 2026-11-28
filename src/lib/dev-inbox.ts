import { getOwner } from "./session";

/** The dev inbox exists only with EMAIL_TRANSPORT=dev; in production builds it also requires the owner. */
export async function devInboxAllowed() {
  if ((process.env.EMAIL_TRANSPORT ?? "dev") !== "dev") return false;
  if (process.env.NODE_ENV !== "production") return true;
  return !!(await getOwner());
}

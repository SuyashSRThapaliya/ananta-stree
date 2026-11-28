import { db } from "./db";
import { jobLog } from "./db/schema";

/** Remove email addresses and long tokens from anything that is logged. */
export function redact(message: string): string {
  return message
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]")
    .replace(/[A-Za-z0-9_-]{32,}/g, (m) => (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(m) ? m : "[token]"));
}

export async function log(level: "info" | "warn" | "error", scope: string, message: string) {
  const clean = redact(message).slice(0, 2000);
  const line = `[${new Date().toISOString()}] ${level.toUpperCase()} ${scope}: ${clean}`;
  if (level === "error") console.error(line); else console.log(line);
  try { await db.insert(jobLog).values({ level, scope, message: clean }); } catch { /* logging must never throw */ }
}

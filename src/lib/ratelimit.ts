import { createHmac } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "./db";

/** Fixed-window rate limiter stored in Postgres so it works across serverless instances. */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const hashed = createHmac("sha256", process.env.BETTER_AUTH_SECRET ?? "rl").update(key).digest("hex").slice(0, 40);
  const res = await db.execute<{ count: number }>(sql`
    insert into public_rate_limits (key, window_start, count) values (${hashed}, now(), 1)
    on conflict (key) do update set
      count = case when public_rate_limits.window_start < now() - make_interval(secs => ${windowSeconds}) then 1 else public_rate_limits.count + 1 end,
      window_start = case when public_rate_limits.window_start < now() - make_interval(secs => ${windowSeconds}) then now() else public_rate_limits.window_start end
    returning count`);
  return Number(res.rows[0].count) <= limit;
}

export function clientIp(h: Headers): string {
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim();
}

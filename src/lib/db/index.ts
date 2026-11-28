import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

type DB = NodePgDatabase<typeof schema>;
const g = globalThis as unknown as { __wnPool?: Pool; __wnDb?: DB };

function create(): DB {
  const pool =
    g.__wnPool ??
    new Pool({
      connectionString: process.env.DATABASE_URL,
      max: Number(process.env.DATABASE_POOL_MAX ?? 5),
      ssl: /sslmode=require/.test(process.env.DATABASE_URL ?? "") ? { rejectUnauthorized: false } : undefined,
    });
  g.__wnPool = pool;
  return drizzle(pool, { schema });
}

export const db: DB = g.__wnDb ?? (g.__wnDb = create());
export function pool(): Pool {
  if (!g.__wnPool) create();
  return g.__wnPool!;
}
export { schema };

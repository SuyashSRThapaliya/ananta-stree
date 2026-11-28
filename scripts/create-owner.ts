import "./load-env";
import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline";
import { hashPassword } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { db, pool } from "../src/lib/db";
import { account, session, user } from "../src/lib/db/schema";

/**
 * Create (or reset the password of) the single owner account.
 *   npm run owner:create -- --email you@example.com [--name "Ananta Stree"] [--reset]
 * The password is read from OWNER_PASSWORD or typed at a hidden prompt.
 */
const args = process.argv.slice(2);
const arg = (flag: string) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : undefined; };
const email = (arg("--email") ?? process.env.OWNER_EMAIL ?? "").trim().toLowerCase();
const name = arg("--name") ?? "Ananta Stree";
const reset = args.includes("--reset");

async function promptHidden(q: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  const out = rl as unknown as { _writeToOutput: (s: string) => void; output: NodeJS.WriteStream };
  out._writeToOutput = (s: string) => { if (s.includes(q)) out.output.write(s); };
  return new Promise((res) => rl.question(q, (a) => { rl.close(); process.stdout.write("\n"); res(a); }));
}

if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { console.error("Provide --email you@example.com"); process.exit(1); }
const password = process.env.OWNER_PASSWORD ?? (await promptHidden("Password (12+ characters): "));
if (password.length < 12) { console.error("Password must be at least 12 characters."); process.exit(1); }

const existing = await db.select().from(user);
const hash = await hashPassword(password);
if (existing.length && !reset) {
  console.error(`An owner account already exists (${existing[0].email}). Use --reset to change its password.`);
  process.exit(1);
}
if (existing.length && reset) {
  const u = existing[0];
  await db.update(user).set({ email, name, updatedAt: new Date() }).where(eq(user.id, u.id));
  await db.update(account).set({ password: hash, updatedAt: new Date() }).where(eq(account.userId, u.id));
  await db.delete(session).where(eq(session.userId, u.id));
  console.log("Owner password reset. All existing sessions were signed out.");
} else {
  const id = randomUUID();
  await db.insert(user).values({ id, email, name, emailVerified: true });
  await db.insert(account).values({ id: randomUUID(), accountId: id, providerId: "credential", userId: id, password: hash });
  console.log(`Owner account created for ${email}. Sign in at /login.`);
}
await pool().end();

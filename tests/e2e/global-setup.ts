import { execSync, spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import pg from "pg";

/** Reset the database to a known state, create the owner, seed demo content, and start the background worker. */
export default async function globalSetup() {
  const url = process.env.DATABASE_URL ?? "postgres://wn:wn@localhost:5432/ananta";
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  await c.query(`truncate table deliveries, newsletter_issues, confirmation_tokens, subscribers, email_events, publication_jobs,
    slug_redirects, editorial_notes, sources, corrections, revisions, article_topics, articles, media, settings, stories,
    dev_emails, job_log, public_rate_limits, rate_limit, session, account, verification, "user" cascade`);
  // Keep the core section sub-topics (created by migration); remove any others.
  await c.query(`delete from topics where category = ''`);
  await c.end();
  const env = { ...process.env, DATABASE_URL: url, OWNER_PASSWORD: "ananta-test-password" };
  execSync("npx tsx scripts/create-owner.ts --email admin@example.com --name \"Ananta Stree\"", { env, stdio: "inherit" });
  execSync("npx tsx scripts/seed.ts", { env, stdio: "inherit" });

  // A small original test image (a labelled diagram) for upload tests.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"><rect width="800" height="500" fill="#fffdf8"/>
    <circle cx="250" cy="250" r="120" fill="none" stroke="#0f6b6b" stroke-width="12"/><circle cx="550" cy="250" r="120" fill="none" stroke="#1c2a44" stroke-width="12"/>
    <text x="250" y="450" font-size="36" text-anchor="middle" font-family="Arial">Before</text><text x="550" y="450" font-size="36" text-anchor="middle" font-family="Arial">After</text></svg>`;
  mkdirSync("tests/e2e/fixtures", { recursive: true });
  writeFileSync("tests/e2e/fixtures/diagram.png", await sharp(Buffer.from(svg)).png().toBuffer());

  const worker = spawn("npx", ["tsx", "scripts/worker.ts"], { env: { ...env, WORKER_INTERVAL_SECONDS: "5" }, stdio: "ignore", detached: true });
  writeFileSync("/tmp/wn-worker.pid", String(worker.pid));
  worker.unref();
}

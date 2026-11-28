import "./load-env";
import { runDueJobs } from "../src/lib/jobs";

/**
 * Long-running worker for scheduled publishing and newsletter delivery.
 * Alternative to the /api/cron/tick endpoint. Safe to run several copies at once.
 *   npm run worker            # loop every WORKER_INTERVAL_SECONDS (default 20)
 *   npm run worker -- --once  # one pass, then exit
 */
const once = process.argv.includes("--once");
const interval = Number(process.env.WORKER_INTERVAL_SECONDS ?? 20) * 1000;
let stopping = false;
process.on("SIGINT", () => (stopping = true));
process.on("SIGTERM", () => (stopping = true));

do {
  try {
    const r = await runDueJobs(30_000);
    if (r.published || r.started || r.sent || r.finished) console.log(`[worker] ${new Date().toISOString()}`, r);
  } catch (e) {
    console.error("[worker] tick failed:", (e as Error).message);
  }
  if (once) break;
  await new Promise((r) => setTimeout(r, interval));
} while (!stopping);
process.exit(0);

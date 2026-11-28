import { readFileSync } from "node:fs";
export default async function globalTeardown() {
  try { process.kill(-Number(readFileSync("/tmp/wn-worker.pid", "utf8")), "SIGTERM"); } catch { /* already stopped */ }
}

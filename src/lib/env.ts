/** Centralised, server-only environment access. */
function req(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (v === undefined || v === "") throw new Error(`Missing environment variable ${name}`);
  return v;
}

export const env = {
  get databaseUrl() { return req("DATABASE_URL"); },
  get siteUrl() { return (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""); },
  get authSecret() { return req("BETTER_AUTH_SECRET"); },
  get storageDriver() { return (process.env.STORAGE_DRIVER ?? "local") as "local" | "s3"; },
  get emailTransport() { return (process.env.EMAIL_TRANSPORT ?? "dev") as "dev" | "smtp" | "resend"; },
  get emailFrom() { return process.env.EMAIL_FROM ?? "Ananta Stree <newsletter@localhost>"; },
  get emailReplyTo() { return process.env.EMAIL_REPLY_TO || undefined; },
  get cronSecret() { return process.env.CRON_SECRET ?? ""; },
  get contactEmail() { return process.env.PUBLIC_CONTACT_EMAIL ?? ""; },
};

import { expect, type Page } from "@playwright/test";
import pg from "pg";

export const OWNER = { email: "admin@example.com", password: "ananta-test-password" };
export const db = new pg.Pool({ connectionString: process.env.DATABASE_URL ?? "postgres://wn:wn@localhost:5432/ananta", max: 3 });
export const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query(sql, params)).rows as T[];
export const CRON = process.env.CRON_SECRET ?? "dev-cron-secret";

export async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(OWNER.email);
  await page.getByLabel("Password").fill(OWNER.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/dashboard");
}

export async function waitSaved(page: Page) {
  await expect(page.getByTestId("save-state")).toHaveText(/^Saved/, { timeout: 15_000 });
}

/** Read the newest dev-inbox email to an address whose subject matches. */
export async function latestMail(to: string, subject?: RegExp) {
  const rows = await q<{ id: string; subject: string; html: string; headers: Record<string, string> }>(
    "select id, subject, html, headers from dev_emails where \"to\" = $1 order by created_at desc", [to]);
  return rows.find((r) => !subject || subject.test(r.subject)) ?? null;
}

export async function tick(request: import("@playwright/test").APIRequestContext) {
  const r = await request.post("/api/cron/tick", { headers: { Authorization: `Bearer ${CRON}` } });
  expect(r.status()).toBe(200);
  return r.json();
}

export async function writePost(page: Page, title: string, paragraphs: string[]) {
  await page.getByTestId("new-post").click();
  await page.waitForURL(/\/dashboard\/posts\/[0-9a-f-]{36}$/);
  await page.getByTestId("title-input").fill(title);
  const body = page.getByTestId("editor-body");
  await body.click();
  for (const [i, p] of paragraphs.entries()) {
    await page.keyboard.type(p);
    if (i < paragraphs.length - 1) await page.keyboard.press("Enter");
  }
  await waitSaved(page);
  return page.url().split("/").pop()!;
}

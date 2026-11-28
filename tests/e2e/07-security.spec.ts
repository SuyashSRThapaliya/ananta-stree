import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { login, q } from "./helpers";

/** Journey 6: an unauthenticated visitor can't reach anything private. */
test("unauthenticated visitors cannot reach the editor, drafts, subscribers, notes or unpublished media", async ({ browser, playwright }) => {
  const anon = await playwright.request.newContext({ baseURL: "http://localhost:3001" });
  const [draft] = await q<{ id: string; slug: string; title: string }>("select id, slug, title from articles where status = 'draft' limit 1");
  expect(draft).toBeTruthy();

  for (const path of ["/dashboard", `/dashboard/posts/${draft.id}`, `/dashboard/posts/${draft.id}/preview`, "/dashboard/subscribers",
    "/dashboard/newsletter", "/dashboard/settings", "/dashboard/stories", `/preview/${draft.id}`]) {
    const r = await anon.get(path, { maxRedirects: 0 });
    expect([302, 303, 307], path).toContain(r.status());
    expect(r.headers()["location"], path).toContain("/login");
  }
  expect((await anon.post(`/api/admin/articles/${draft.id}`, { data: { version: 1, patch: { title: "hacked" } } })).status()).toBe(401);
  expect((await anon.get("/api/admin/media")).status()).toBe(401);
  expect((await anon.post("/api/admin/media", { multipart: { file: { name: "x.png", mimeType: "image/png", buffer: readFileSync("tests/e2e/fixtures/diagram.png") } } })).status()).toBe(401);
  expect((await anon.post("/api/cron/tick")).status()).toBe(401);
  expect((await anon.post("/api/webhooks/resend", { data: { type: "email.bounced" } })).status()).toBe(401);
  const signup = await anon.post("/api/auth/sign-up/email", { data: { email: "intruder@example.com", password: "intruder-password-1", name: "x" } });
  expect(signup.ok()).toBe(false);
  expect(await q("select id from \"user\" where email = 'intruder@example.com'")).toHaveLength(0);

  // Drafts are invisible everywhere public.
  expect((await anon.get(`/article/${draft.slug}`)).status()).toBe(404);
  for (const path of ["/api/search?q=draft", "/feed.xml", "/sitemap.xml", "/category/soothe", "/articles"]) {
    expect(await (await anon.get(path)).text(), path).not.toContain(draft.title);
  }

  // Story submitters' emails and unapproved stories never appear publicly.
  await q("insert into stories (title, content, author_name, author_email, status) values ('PENDING-STORY-TITLE', 'pending story text that is long enough', 'Pending Person', 'pending-person@example.com', 'pending')");
  for (const path of ["/", "/community"]) {
    const body = await (await anon.get(path)).text();
    expect(body, path).not.toContain("PENDING-STORY-TITLE");
    expect(body, path).not.toContain("pending-person@example.com");
  }

  // Unpublished media: owner can see it, anonymous visitors get 404.
  const owner = await browser.newPage();
  await login(owner);
  const up = await owner.request.post("/api/admin/media", { multipart: { file: { name: "private.png", mimeType: "image/png", buffer: readFileSync("tests/e2e/fixtures/diagram.png") } } });
  expect(up.status()).toBe(200);
  const { id: mediaId } = await up.json();
  expect((await owner.request.get(`/media/${mediaId}/preview.webp`)).status()).toBe(200);
  expect((await anon.get(`/media/${mediaId}/preview.webp`)).status()).toBe(404);
  // Uploading something that isn't an image is rejected.
  const bad = await owner.request.post("/api/admin/media", { multipart: { file: { name: "evil.png", mimeType: "image/png", buffer: Buffer.from("<script>alert(1)</script>") } } });
  expect(bad.status()).toBe(400);

  // Subscriber data never appears publicly.
  const emails = await q<{ email: string }>("select email from subscribers");
  expect((await anon.get("/dev/inbox")).status()).toBe(404); // owner-only in production builds
  for (const path of ["/", "/subscribe", "/feed.xml", "/sitemap.xml"]) {
    const body = await (await anon.get(path)).text();
    for (const e of emails) expect(body, path).not.toContain(e.email);
  }
  await anon.dispose();
});

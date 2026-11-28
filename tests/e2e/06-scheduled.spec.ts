import { expect, test } from "@playwright/test";
import { login, q, tick, waitSaved, writePost } from "./helpers";

const TITLE = "Scheduled: a nourishing winter soup";

/** Journey 4: a scheduled post goes live with the browser closed; retries don't duplicate. */
test("scheduled post publishes on time with the browser closed, and retries never duplicate", async ({ browser, request }) => {
  test.setTimeout(240_000);
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await login(page);
  const id = await writePost(page, TITLE, ["A warming soup for cold evenings, with lentils, ginger and turmeric. This short post shares the recipe and why it is comforting."]);
  await page.getByTestId("description-input").fill("A warming lentil soup for winter evenings.");
  await waitSaved(page);

  await page.getByTestId("publish-btn").click();
  await page.getByTestId("schedule-radio").check();
  await expect(page.getByRole("dialog")).toContainText("America/Chicago"); // time zone shown beside the controls
  // Schedule two minutes from now in the site's time zone.
  const local = await page.evaluate(() => {
    const d = new Date(Date.now() + 2 * 60_000);
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
    const g = (t: string) => parts.find((p) => p.type === t)!.value;
    return `${g("year")}-${g("month")}-${g("day")}T${g("hour")}:${g("minute")}`;
  });
  await page.getByTestId("schedule-input").fill(local);
  await page.getByTestId("notify-check").check();
  await expect(page.getByRole("dialog")).toContainText("emailed once, at the scheduled time");
  await page.getByTestId("confirm-publish").click();
  await expect(page.getByTestId("publish-done")).toContainText("even if this tab is closed");
  await expect(page.getByTestId("status-chip")).toHaveText("Scheduled");
  const [{ slug, published_at }] = await q<{ slug: string; published_at: Date }>("select published_slug as slug, published_at from articles where id = $1", [id]);
  await ctx.close(); // the author's browser is gone from here on

  // Not public yet: page, search and feed all hide it.
  expect((await request.get(`/article/${slug}`)).status()).toBe(404);
  expect(await (await request.get("/feed.xml")).text()).not.toContain(TITLE);

  // Wait for the scheduled time; the background worker (started in global setup) does the rest.
  const wait = new Date(published_at).getTime() - Date.now() + 1000;
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  await expect(async () => { expect((await request.get(`/article/${slug}`)).status()).toBe(200); }).toPass({ timeout: 15_000 });
  await expect(async () => {
    const [j] = await q<{ status: string }>("select status from publication_jobs where article_id = $1 order by created_at desc limit 1", [id]);
    const [i] = await q<{ status: string }>("select status from newsletter_issues where article_id = $1", [id]);
    expect(j.status).toBe("done"); expect(i.status).toBe("sent");
  }).toPass({ timeout: 60_000 });

  const confirmed = Number((await q<{ n: string }>("select count(*) n from subscribers where status = 'confirmed'"))[0].n);
  const countMail = async () => Number((await q<{ n: string }>("select count(*) n from dev_emails where subject = $1", [TITLE]))[0].n);
  expect(await countMail()).toBe(confirmed);

  // Simulate a retry storm: force jobs back to "pending/queued/pending" and run several ticks at once.
  await q("update publication_jobs set status = 'pending' where article_id = $1", [id]);
  await q("update newsletter_issues set status = 'queued' where article_id = $1", [id]);
  await q("update deliveries set status = 'pending' where issue_id = (select id from newsletter_issues where article_id = $1)", [id]);
  await Promise.all([tick(request), tick(request), tick(request)]);
  await tick(request);

  expect(await q("select id from articles where published_slug = $1", [slug])).toHaveLength(1);
  expect(await q("select id from newsletter_issues where article_id = $1", [id])).toHaveLength(1);
  expect(Number((await q<{ n: string }>("select count(*) n from deliveries where issue_id = (select id from newsletter_issues where article_id = $1)", [id]))[0].n)).toBe(confirmed);
  expect(await countMail()).toBe(confirmed); // idempotency keys stopped every duplicate send
  const [{ n: perAddress }] = await q<{ n: string }>("select max(c)::text n from (select count(*) c from dev_emails where subject = $1 group by \"to\") x", [TITLE]);
  expect(Number(perAddress)).toBe(1);
});

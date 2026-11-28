import { expect, test } from "@playwright/test";
import { login, q } from "./helpers";

/** Journey 5: correct a published post and change its slug; old link works; no new email. */
test("author corrects a published post and changes its URL without re-mailing subscribers", async ({ page, request }) => {
  page.on("dialog", (d) => d.accept());
  const [{ id, slug }] = await q<{ id: string; slug: string }>("select id, published_slug as slug from articles where title like 'Gentle yoga%'");
  const mailsBefore = Number((await q<{ n: string }>("select count(*) n from dev_emails"))[0].n);
  const issuesBefore = await q("select id, status from newsletter_issues order by id");

  await login(page);
  await page.goto(`/dashboard/posts/${id}`);
  await page.getByTestId("sb-corrections").getByRole("button", { name: /Corrections/ }).click();
  await page.getByTestId("correction-input").fill("An earlier version said to hold each pose for five minutes. It should say one to two minutes.");
  await page.getByTestId("correction-add").click();
  await expect(page.getByTestId("sb-corrections")).toContainText("one to two minutes");

  await page.getByTestId("sb-permalink").getByRole("button", { name: /Permalink/ }).click();
  await page.getByTestId("slug-input").fill("yoga-for-period-cramps");
  await page.getByTestId("slug-save").click();
  await expect(page.getByTestId("sb-permalink")).toContainText("old link will keep working");
  await page.getByTestId("publish-btn").click();
  await expect(page.getByRole("dialog")).toContainText("Will not be emailed");
  await page.getByTestId("confirm-publish").click();
  await expect(page.getByTestId("publish-done")).toBeVisible();

  const old = await request.get(`/article/${slug}`, { maxRedirects: 0 });
  expect(old.status()).toBe(308);
  expect(old.headers()["location"]).toContain("/article/yoga-for-period-cramps");
  await page.goto(`/article/${slug}`);
  await expect(page).toHaveURL(/\/article\/yoga-for-period-cramps$/);
  await expect(page.getByText("This article has been corrected")).toBeVisible();
  await expect(page.locator("#corrections")).toContainText("one to two minutes");

  // Let the worker run, then confirm nothing was emailed and no issue changed.
  await page.waitForTimeout(7000);
  expect(Number((await q<{ n: string }>("select count(*) n from dev_emails"))[0].n)).toBe(mailsBefore);
  expect(await q("select id, status from newsletter_issues order by id")).toEqual(issuesBefore);
});

import { expect, test } from "@playwright/test";
import { login, q, waitSaved, writePost } from "./helpers";

const NOTE = "PRIVATE-NOTE-check-with-yoga-teacher";
export const TITLE = "Gentle yoga for painful periods";

/** Author journey: draft with image, private note, section + topic, leave/return, preview, publish. */
test("author writes a post, files it under Soothe → Yoga, previews and publishes it", async ({ page, context }) => {
  page.on("dialog", (d) => d.accept());
  await login(page);
  const id = await writePost(page, TITLE, [
    "Some gentle poses can make period cramps easier to live with. This post walks through a short, calm routine.",
    "Move slowly, breathe deeply, and stop if anything hurts.",
  ]);

  await page.getByTestId("image-menu").click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("menuitem", { name: "Upload from computer" }).click();
  await (await chooser).setFiles("tests/e2e/fixtures/diagram.png");
  await expect(page.getByRole("dialog", { name: "Image with caption" })).toBeVisible();
  await page.getByLabel("Caption *").fill("Child's pose, one of the poses in this routine.");
  await page.getByLabel("Alt text (describe the image for screen readers)").fill("Two circles labelled Before and After.");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator(".ed-block[data-type=figure] img")).toBeVisible();

  await page.getByTestId("editor-body").getByText("breathe").dblclick();
  await page.getByTestId("tb-note").click();
  await page.getByLabel("Note to yourself").fill(NOTE);
  await page.getByRole("button", { name: "Save note" }).click();

  await page.getByTestId("category-select").selectOption("soothe");
  await page.getByTestId("sb-topics").getByLabel("Yoga").check();
  await page.getByTestId("description-input").fill("A short, calm yoga routine for period cramps.");
  await waitSaved(page);

  await page.goto("/dashboard");
  await expect(page.getByRole("link", { name: TITLE, exact: true })).toBeVisible();
  await page.getByRole("link", { name: TITLE, exact: true }).click();
  await expect(page.getByTestId("title-input")).toHaveValue(TITLE);
  await expect(page.getByTestId("category-select")).toHaveValue("soothe");
  await expect(page.locator(".ed-private-note")).toHaveAttribute("data-note", NOTE);

  const preview = await context.newPage();
  await preview.goto(`/dashboard/posts/${id}/preview`);
  const frame = preview.frameLocator("iframe[title='Mobile preview']");
  await expect(frame.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();
  expect(await preview.frameLocator("iframe[title='Desktop preview']").locator("body").innerHTML()).not.toContain(NOTE);
  await preview.close();

  await page.getByTestId("publish-btn").click();
  await expect(page.getByRole("dialog")).toContainText("/article/");
  await page.getByTestId("confirm-publish").click();
  await expect(page.getByTestId("publish-done")).toContainText("live at");
  const [{ slug }] = await q<{ slug: string }>("select published_slug as slug from articles where id = $1", [id]);

  const html = await (await page.request.get(`/article/${slug}`)).text();
  expect(html).not.toContain(NOTE);
  const pub = await context.newPage();
  await pub.goto(`/article/${slug}`);
  await expect(pub.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();
  await expect(pub.getByText("Back to Soothe")).toBeVisible();
  const img = pub.locator(".as-prose figure img");
  await expect(img).toBeVisible();
  expect(await img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
  await expect(pub.getByRole("link", { name: "#Yoga" })).toBeVisible();
  for (const path of ["/", "/feed.xml", "/sitemap.xml", "/api/search?q=yoga", "/category/soothe"]) {
    expect(await (await page.request.get(path)).text(), path).not.toContain(NOTE);
  }
});

import { expect, test } from "@playwright/test";
import { login, q } from "./helpers";

const TITLE = "Learning to rest without guilt";

/** Community journey: a reader submits a story; it stays hidden until the admin approves it. */
test("reader submits a story, admin approves it, and it appears without the email", async ({ page, browser }) => {
  await page.goto("/community");
  await page.getByLabel("Your Name", { exact: true }).fill("Asha R.");
  await page.getByLabel("Email Address", { exact: true }).fill("asha@example.com");
  await page.getByLabel("Story Title").fill(TITLE);
  await page.getByLabel("Your Story").fill("For years I treated rest as something I had to earn. Slowly I learned that resting is part of caring for myself, not a reward for being productive.");
  await page.getByRole("button", { name: /Submit Your Story/ }).click();
  await expect(page.getByText("Your story will be reviewed and published soon.")).toBeVisible();

  // Not public yet.
  await page.goto("/community");
  await expect(page.getByText(TITLE)).toHaveCount(0);
  expect(await q("select status from stories where title = $1", [TITLE])).toEqual([{ status: "pending" }]);

  // Admin reviews it in the dashboard.
  const admin = await browser.newPage();
  await login(admin);
  await expect(admin.getByRole("link", { name: /Community stories/ })).toContainText("1");
  await admin.getByRole("link", { name: /Community stories/ }).click();
  const card = admin.getByTestId("story-card").filter({ hasText: TITLE });
  await expect(card).toContainText("asha@example.com"); // the admin can see the email
  await card.getByRole("button", { name: "Approve & publish" }).click();
  await expect(admin.getByTestId("story-card").filter({ hasText: TITLE })).toHaveCount(0);

  // Now public on Community and the home page, without the email.
  await page.goto("/community");
  await expect(page.getByRole("heading", { name: TITLE })).toBeVisible();
  await expect(page.getByText("Asha R.")).toBeVisible();
  expect(await page.content()).not.toContain("asha@example.com");
  await page.goto("/");
  await expect(page.getByRole("heading", { name: TITLE })).toBeVisible();

  // Unpublishing hides it again.
  await admin.goto("/dashboard/stories?status=approved");
  await admin.getByTestId("story-card").filter({ hasText: TITLE }).getByRole("button", { name: "Unpublish" }).click();
  await page.goto("/community");
  await expect(page.getByRole("heading", { name: TITLE })).toHaveCount(0);
  await admin.goto("/dashboard/stories?status=rejected");
  await admin.getByTestId("story-card").filter({ hasText: TITLE }).getByRole("button", { name: "Approve & publish" }).click();
});

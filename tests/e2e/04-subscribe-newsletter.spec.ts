import { expect, test, type Page } from "@playwright/test";
import { latestMail, login, q } from "./helpers";

const READER = "reader@example.com";
const FRIEND = "friend@example.com";

async function subscribe(page: Page, email: string) {
  // The "Join Our Circle" form in the footer of every page.
  await page.goto("/about");
  const footer = page.locator("footer");
  await footer.getByLabel("Email address").fill(email);
  await footer.getByRole("button", { name: /Subscribe/ }).click();
  await expect(footer.getByRole("status")).toContainText("Check your inbox");
}
const confirmLink = (html: string) => html.match(/href="([^"]*\/subscribe\/confirm\?token=[^"]+)"/)![1].replace(/&amp;/g, "&");

async function waitIssue(page: Page, status: RegExp) {
  await expect(async () => { await page.reload(); await expect(page.getByTestId("issue-status")).toHaveText(status); }).toPass({ timeout: 45_000 });
}

/** Journey 2: double opt-in, one issue, unsubscribe, next issue skips that address. */
test("reader subscribes, confirms, receives one issue, unsubscribes, and is skipped next time", async ({ page, browser }) => {
  await subscribe(page, READER);
  await subscribe(page, READER); // repeat submission is handled gracefully (same neutral message, no error)
  const conf = await latestMail(READER, /Confirm your subscription/);
  expect(conf).not.toBeNull();
  expect(await q("select * from dev_emails where \"to\" = $1", [READER])).toHaveLength(1); // cooldown prevented a duplicate


  const link = confirmLink(conf!.html);
  await page.goto(link);
  await expect(page).toHaveURL(/state=confirmed/);
  await expect(page.getByRole("heading", { name: /Welcome to our circle/ })).toBeVisible();
  await page.goto(link);
  await expect(page.getByRole("heading", { name: "You're already subscribed" })).toBeVisible();

  // Expired-link state.
  await subscribe(page, "late@example.com");
  await q("update confirmation_tokens set expires_at = now() - interval '1 hour' where subscriber_id = (select id from subscribers where email = 'late@example.com')");
  await page.goto(confirmLink((await latestMail("late@example.com"))!.html));
  await expect(page.getByRole("heading", { name: "That link has expired" })).toBeVisible();

  // A second confirmed reader, so we can prove the next issue still goes out but skips the first.
  await subscribe(page, FRIEND);
  await page.goto(confirmLink((await latestMail(FRIEND))!.html));
  await expect(page).toHaveURL(/state=confirmed/);

  // Author: preview, test-send, then send the newsletter for the published post.
  const author = await browser.newPage();
  await login(author);
  // Local inbox UI (owner-only in production builds) shows the confirmation message.
  await author.goto("/dev/inbox");
  await author.getByRole("link", { name: /Confirm your subscription/ }).first().click();
  await expect(author.getByTestId("mail-links")).toContainText("/subscribe/confirm?token=");
  await author.goto("/dashboard/newsletter");
  await expect(author.getByTestId("subscriber-count")).toContainText("2 confirmed");
  await author.locator("li", { hasText: "Gentle yoga for painful periods" }).getByRole("button", { name: "Prepare newsletter" }).click();
  await author.waitForURL(/\/dashboard\/newsletter\/[0-9a-f-]{36}$/);
  await author.getByTestId("issue-intro").fill("A calm routine I come back to every month. I hope it helps you too.");
  await author.getByRole("button", { name: "Save message" }).click();
  await expect(author.getByTestId("issue-msg")).toContainText("Saved");
  await expect(author.frameLocator("iframe[title='Email preview']").getByText("A calm routine I come back to")).toBeVisible();
  await author.getByTestId("test-to").fill("admin@example.com");
  await author.getByTestId("send-test").click();
  await expect(author.getByTestId("issue-msg")).toContainText("Test sent");
  expect((await latestMail("admin@example.com", /^\[Test\]/))).not.toBeNull();
  expect(await latestMail(READER, /Gentle yoga/)).toBeNull(); // test sends never reach subscribers

  await author.getByTestId("send-newsletter").click();
  await author.getByTestId("confirm-send").click();
  await expect(author.getByTestId("issue-msg")).toContainText("Queued");
  await waitIssue(author, /Complete/);

  const issueMail = await latestMail(READER, /Gentle yoga for painful periods/);
  expect(issueMail).not.toBeNull();
  expect(issueMail!.html).toContain("A calm routine I come back to");
  expect(issueMail!.headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
  expect(await q("select * from dev_emails where \"to\" = $1 and subject like 'Gentle yoga%'", [READER])).toHaveLength(1);

  // Reader unsubscribes from the link in the email.
  const unsub = issueMail!.html.match(/href="([^"]*\/unsubscribe\/[^"]+)"/)![1];
  await page.goto(unsub);
  await page.getByRole("button", { name: "Unsubscribe me" }).click();
  await expect(page.getByRole("heading", { name: /You.ve been unsubscribed/ })).toBeVisible();

  // The next issue (the sample post) skips the unsubscribed address.
  await author.goto("/dashboard/newsletter");
  await author.locator("li", { hasText: "Sample post" }).getByRole("button", { name: "Prepare newsletter" }).click();
  await author.waitForURL(/\/dashboard\/newsletter\/[0-9a-f-]{36}$/);
  await expect(author.getByRole("button", { name: "Send newsletter…" })).toBeVisible();
  await author.getByTestId("send-newsletter").click();
  await expect(author.getByTestId("confirm-send")).toHaveText(/send to 1 subscriber$/);
  await author.getByTestId("confirm-send").click();
  await waitIssue(author, /Complete/);
  expect(await latestMail(FRIEND, /Sample post/)).not.toBeNull();
  expect(await latestMail(READER, /Sample post/)).toBeNull();
});

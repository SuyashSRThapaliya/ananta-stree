import { expect, test } from "@playwright/test";
import { login } from "./helpers";

/** The admin fills in "About the Author" in Settings; visitors see it above "About Ananta_Stree". */
test("admin adds an author photo and bio, and it appears at the top of the About page", async ({ browser, playwright }) => {
  const anon = await playwright.request.newContext({ baseURL: "http://localhost:3001" });
  // Hidden until there's a bio or photo.
  expect(await (await anon.get("/about")).text()).not.toContain("About the <span");

  const admin = await browser.newPage();
  await login(admin);
  await admin.getByRole("link", { name: "Settings" }).click();
  const card = admin.getByTestId("author-card");
  await card.getByTestId("media-upload").setInputFiles("tests/e2e/fixtures/diagram.png");
  await expect(card.locator("img.ed-media-preview")).toBeVisible();
  await admin.getByTestId("setting-authorName").fill("Sneha Acharya");
  await admin.getByTestId("setting-authorTitle").fill("Founder & Writer");
  await admin.getByTestId("author-bio").click();
  await admin.keyboard.type("I started Ananta Stree to share what I learn about women's health, in plain language.");
  await admin.getByTestId("save-settings").click();
  await expect(admin.getByRole("status").filter({ hasText: "Settings saved." })).toBeVisible();

  const page = await browser.newPage(); // a visitor (not signed in)
  await page.goto("/about");
  const author = page.locator("#author");
  await expect(author.getByRole("heading", { name: "About the Author" })).toBeVisible();
  await expect(author.getByRole("heading", { name: "Sneha Acharya" })).toBeVisible();
  await expect(author).toContainText("Founder & Writer");
  await expect(author).toContainText("I started Ananta Stree to share");
  const img = author.locator("img");
  await expect(img).toBeVisible();
  expect(await img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
  // It sits above the "About Ananta_Stree" heading.
  const authorTop = (await author.boundingBox())!.y;
  const aboutTop = (await page.getByRole("heading", { name: /About Ananta_Stree/ }).boundingBox())!.y;
  expect(authorTop).toBeLessThan(aboutTop);
  await anon.dispose();
});

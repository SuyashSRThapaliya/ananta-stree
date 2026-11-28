import { devices, expect, test } from "@playwright/test";

/** Reader journey: menu sub-items open the right filtered section, search works, phone layout works. */
test("menu sub-items open their section filtered to that topic", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Wellness • Wisdom • Womanhood")).toHaveCount(0); // pill removed
  const nav = page.getByRole("navigation", { name: "Main" });
  await nav.getByRole("link", { name: "Nourish" }).hover();
  await nav.getByRole("link", { name: "Nutrition" }).click();
  await expect(page).toHaveURL(/\/category\/nourish\?topic=nutrition/);
  await expect(page.getByRole("button", { name: "Nutrition" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("link", { name: /Sample post/ })).toBeVisible();
  await expect(page.locator("#articles")).toBeInViewport();

  // Other sub-topics in the same section filter on the same page.
  await page.getByRole("button", { name: "Recipes" }).click();
  await expect(page).toHaveURL(/topic=recipes/);
  await expect(page.getByText("No articles found for this filter.")).toBeVisible();
  await page.getByRole("button", { name: "All", exact: true }).click();
  await expect(page.getByRole("link", { name: /Sample post/ })).toBeVisible();

  // Soothe → Yoga shows the author's new post only.
  await nav.getByRole("link", { name: "Soothe" }).hover();
  await nav.getByRole("link", { name: "Yoga" }).click();
  await expect(page).toHaveURL(/\/category\/soothe\?topic=yoga/);
  await expect(page.getByRole("link", { name: /Gentle yoga for painful periods/ })).toBeVisible();
  await page.getByRole("button", { name: "PCOS Management" }).click();
  await expect(page.getByRole("link", { name: /Gentle yoga/ })).toHaveCount(0);

  // Search overlay.
  await page.getByRole("button", { name: "Search" }).click();
  await page.getByLabel("Search articles").fill("cramps");
  await expect(page.getByText(/1 result for/)).toBeVisible();
  await page.getByRole("dialog", { name: "Search" }).getByRole("link", { name: /Gentle yoga/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Gentle yoga for painful periods");
});

test.describe("on a phone", () => {
  const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices["Pixel 7"];
  test.use({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch });
  test("mobile menu sub-item opens the filtered section", async ({ page }) => {
    await page.goto("/");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("link", { name: "Yoga", exact: true }).click();
    await expect(page).toHaveURL(/\/category\/soothe\?topic=yoga/);
    await expect(page.getByRole("button", { name: "Yoga" })).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("link", { name: /Gentle yoga/ }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Gentle yoga for painful periods");
  });
});

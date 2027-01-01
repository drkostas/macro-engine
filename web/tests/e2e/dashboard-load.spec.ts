import { test, expect } from "@playwright/test";

test.describe("Dashboard smoke", () => {
  test("loads and renders the sandwich, the numbers and the meals", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.getByTestId("day-title")).toHaveText(/^[\d,]+ (left|over)$/);
    await expect(page.getByRole("group", { name: "The meals of today" })).toBeVisible();
    await expect(page.getByText("Eaten", { exact: true })).toBeVisible();
    await expect(page.getByText("Protein").first()).toBeVisible();
    await expect(page.getByText("Carbs").first()).toBeVisible();
    await expect(page.getByText("Fat").first()).toBeVisible();
    await expect(page.getByText("Fiber").first()).toBeVisible();
    await expect(page.getByText("Breakfast").first()).toBeVisible();
    await expect(page.getByText("Lunch").first()).toBeVisible();
    await expect(page.getByText("Dinner").first()).toBeVisible();
    await expect(page.getByText("Pre-Sleep").first()).toBeVisible();
  });

  test("compact floating bar appears after scrolling past hero", async ({ page }) => {
    await page.goto("/dashboard");
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => window.scrollTo(0, 600));
    const floatingBar = page.locator("text=/P$/").locator("..").locator("..");
    await expect(floatingBar.first()).toBeVisible();
    await expect(page.getByTestId("day-strip")).toContainText(/ of [\d,]+/);
  });
});

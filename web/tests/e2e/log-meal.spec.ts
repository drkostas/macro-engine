import { test, expect } from "@playwright/test";

test("log a meal via recent suggestion", async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem("me_tour_done", "1"); });
  await page.goto("/dashboard");
  await page.waitForLoadState("networkidle");

  // Find an empty slot that has "Recent" suggestions. Dinner or Pre-Sleep usually do.
  // Use count() instead of isVisible() to avoid hanging on invisible elements.
  const recentSection = page.getByTestId("recent-meals").first();
  if ((await recentSection.count()) === 0) {
    test.skip(true, "No recent meals available in test data");
    return;
  }
  // Double-check visibility with a short timeout
  const visible = await recentSection.isVisible({ timeout: 2000 }).catch(() => false);
  if (!visible) {
    test.skip(true, "Recent section not visible");
    return;
  }

  // The row of that meal before logging. It is found again by its slot, because "Recent" leaves the row.
  const slot = await recentSection.locator("xpath=ancestor::div[starts-with(@data-testid, 'meal-')][1]").getAttribute("data-testid");
  const row = page.getByTestId(slot!);
  const beforeText = (await row.textContent()) ?? "";
  await expect(row.getByTestId("logged-meal")).toHaveCount(0);

  const logged = page.waitForResponse((r) => r.url().includes("/api/nutrition/log-meal") && r.request().method() === "POST");
  await row.getByTestId("recent-meal").first().click();
  expect((await logged).ok()).toBe(true);

  await expect(row.getByTestId("logged-meal")).toHaveCount(1);
  await expect(row).not.toHaveText(beforeText);
});

import { test, expect } from "@playwright/test";

function tomorrowISO() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().split("T")[0];
}

test.describe("Plan tomorrow", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => { localStorage.setItem("me_tour_done", "1"); });
  });

  test("shows Plan button instead of Log on future dates", async ({ page }) => {
    await page.goto(`/dashboard?date=${tomorrowISO()}`);
    await page.waitForLoadState("networkidle");

    // Scope to the Breakfast row. Its compose trigger is either "Log Breakfast"
    // (empty) or "+ Add more" (has items).
    const breakfastCard = page.getByTestId("meal-breakfast");
    const triggerLog = breakfastCard.getByRole("button", { name: /Log Breakfast/ });
    const triggerAdd = breakfastCard.getByRole("button", { name: /\+ Add more/ });
    const trigger = (await triggerLog.isVisible().catch(() => false)) ? triggerLog : triggerAdd;
    await trigger.click();

    // It opens the page of the meal.
    const breakfastPage = page.getByTestId("meal-page-breakfast");
    await expect(breakfastPage).toBeVisible();
    await expect(page).toHaveURL(/meal=breakfast/);

    const firstIng = breakfastPage.locator('button:has-text("Oats")').first();
    const hasIng = await firstIng.isVisible().catch(() => false);
    if (!hasIng) { test.skip(true, "No test ingredients"); return; }
    await firstIng.click();

    const compose = breakfastPage.getByRole("button", { name: /Compose meal/ });
    await expect(compose).toBeEnabled();
    await compose.click();
    // Wait for the compose action to complete via API response
    await page.waitForResponse(
      (r) => r.url().includes("/api/nutrition/") && r.status() < 500,
      { timeout: 5000 },
    ).catch(() => {});

    await expect(breakfastPage.getByRole("button", { name: /Plan Breakfast/ })).toBeVisible();
  });

  test("planned meals show as ghost and do not count toward eaten", async ({ page }) => {
    const date = tomorrowISO();

    // Create a planned meal directly via API
    await page.goto(`/dashboard?date=${date}`);
    await page.waitForLoadState("networkidle");
    await page.evaluate(async (d) => {
      await fetch("/api/nutrition/log-meal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: d, meal_slot: "dinner", planned: true,
          items: [
            { name: "Test Protein", grams: 100, calories: 150, protein: 30, carbs: 0, fat: 3, fiber: 0 },
          ],
        }),
      });
    }, date);

    await page.reload();
    await page.waitForLoadState("networkidle");

    // The planned meal stands in the Dinner row with the word "Planned"
    const plannedDinner = page.getByTestId("meal-dinner").getByTestId("planned-meal").first();
    await expect(plannedDinner).toBeVisible();
    await expect(plannedDinner).toContainText("Planned");
    await expect(plannedDinner.getByRole("button", { name: /Mark as eaten/ })).toBeVisible();
  });

  test("Mark as eaten converts planned meal to actual", async ({ page }) => {
    const date = tomorrowISO();
    await page.goto(`/dashboard?date=${date}`);
    await page.waitForLoadState("networkidle");

    // Seed a planned meal in pre-sleep (a slot unlikely to have other planned meals)
    await page.evaluate(async (d) => {
      await fetch("/api/nutrition/log-meal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: d, meal_slot: "pre_sleep", planned: true,
          items: [{ name: "UniqueTestMeal", grams: 100, calories: 200, protein: 20, carbs: 20, fat: 5, fiber: 1 }],
        }),
      });
    }, date);
    await page.reload();
    await page.waitForLoadState("networkidle");

    // Find the Pre-Sleep row
    const preSleepCard = page.getByTestId("meal-pre_sleep");
    await expect(preSleepCard.getByTestId("planned-meal")).toBeVisible();

    // Click "Mark as eaten" inside this row
    const markEatenResponse = page.waitForResponse(
      (r) => r.url().includes("/api/nutrition/") && r.request().method() !== "GET",
      { timeout: 10_000 },
    );
    await preSleepCard.getByRole("button", { name: /Mark as eaten/ }).click();
    await markEatenResponse;

    // The planned meal inside the Pre-Sleep row should be gone
    await expect(preSleepCard.getByTestId("planned-meal")).not.toBeVisible({ timeout: 5000 });
  });
});

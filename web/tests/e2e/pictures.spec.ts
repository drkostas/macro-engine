import { mkdirSync } from "node:fs";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { errorsOf, faintWords, SCREENS, tooWide } from "./look";

/**
 * A picture of every page, on a phone and on a wide screen, from the days in db/pictures-seed.sql.
 * They land in pictures/, and CI keeps them. Each page is also checked for what a picture shows too:
 * nothing is wider than the screen, every word can be read, and the page has no error.
 */

const OUT = "pictures";
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().split("T")[0];
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name }).locator("visible=true").first();

interface Context {
  /** Days since an injury. */
  injury: number;
  /** Days until a race. */
  race: number;
  climate: "altitude" | "heat" | "cold";
}

const SCOPE = "/api/nutrition";

/** Nobody is injured, no race is set and the climate is normal. */
async function clear(request: APIRequestContext) {
  const { injury } = await (await request.get(`${SCOPE}/injury`)).json();
  if (injury) expect((await request.patch(`${SCOPE}/injury`, { data: { id: injury.id } })).ok()).toBe(true);
  expect((await request.post(`${SCOPE}/taper`, { data: { race_date: null } })).ok()).toBe(true);
  expect((await request.post(`${SCOPE}/climate`, { data: { env: "normal" } })).ok()).toBe(true);
}

async function set(request: APIRequestContext, { injury, race, climate }: Partial<Context>) {
  const sent = [];
  if (injury !== undefined) {
    const data = { injury_date: day(-injury), type: "acl", rehab_kcal: 250, pre_injury_protein_g_per_kg: 1.8 };
    sent.push(await request.post(`${SCOPE}/injury`, { data }));
  }
  if (race !== undefined) sent.push(await request.post(`${SCOPE}/taper`, { data: { race_date: day(race) } }));
  if (climate) sent.push(await request.post(`${SCOPE}/climate`, { data: { env: climate, sweat_l_per_hour: 1.2, hours: 1 } }));
  for (const response of sent) expect(response.ok()).toBe(true);
}

interface Look {
  name: string;
  url: string;
  /** What somebody does before the picture. */
  act?: (page: Page, size: string) => Promise<void>;
  /** What is true of the invented person while the picture is taken. */
  with?: Partial<Context>;
  /** Only what is on the screen, for something that lies over the page. */
  screen?: boolean;
  only?: "phone" | "wide";
  /** The page answers with an error on purpose. */
  broken?: boolean;
}

const compose = async (page: Page) => {
  for (const food of ["Salmon (raw)", "White Rice (raw)", "Broccoli (raw)"]) {
    await page.getByTestId("meal-page-dinner").getByRole("button", { name: new RegExp(`^${food.replace(/[()]/g, "\\$&")} \\d+ \\|`) }).first().click();
  }
};
const section = (name: string): Look => ({
  name: `settings-${name.toLowerCase().replace(/[^a-z]+/g, "-")}`,
  url: "/settings",
  act: (page) => page.getByRole("group", { name: "Parts of the settings" }).getByRole("button", { name, exact: true }).click(),
});

/** One of the three cards on the day, open under its button. */
const status = (name: "injury" | "taper" | "climate") => async (page: Page) => {
  await page.getByTestId(`status-pill-${name}`).click();
  await expect(page.getByTestId(`${name}-card`)).toBeVisible();
};

/** The Garmin sign-in, answered here. No request leaves the computer that runs the test. */
const garmin = (exchange: object | null, store: object = { ok: true }) => async (page: Page) => {
  await page.route(/workers\.dev|garmin\.com/, (route) => (exchange ? route.fulfill({ json: exchange }) : undefined));
  await page.route("**/api/connections/garmin/ticket", (route) => route.fulfill({ json: store }));
  // The page leaves three seconds after it is connected, which is too soon for a picture.
  await page.evaluate(() => {
    const later = window.setTimeout.bind(window);
    window.setTimeout = ((run: TimerHandler, ms?: number) => (ms === 3000 ? 0 : later(run, ms))) as typeof window.setTimeout;
  });
  await page.getByLabel("The address after the sign-in").fill("https://sso.garmin.com/sso/embed?ticket=ST-0000-example");
  await page.getByRole("button", { name: "Connect Garmin" }).click();
};
const TOKENS = { di_token: "example", di_refresh_token: "example", di_client_id: "example" };

/** The settings of the reminders when the browser gave this answer before. */
const reminders = (permission: string, on: Record<string, string>) => async (page: Page) => {
  await page.addInitScript(
    ([answer, stored]) => {
      Object.defineProperty(Notification, "permission", { configurable: true, get: () => answer });
      localStorage.setItem("macroengine_reminders", stored);
    },
    [permission, JSON.stringify(Object.entries(on).map(([id, time]) => ({ id, time, enabled: true })))] as const,
  );
  await page.reload();
  await page.getByRole("group", { name: "Parts of the settings" }).getByRole("button", { name: "Reminders" }).click();
};

const LOOKS: Look[] = [
  { name: "day", url: "/dashboard" },
  { name: "day-screen", url: "/dashboard", screen: true },
  { name: "day-all-eaten", url: `/dashboard?date=${day(-1)}` },
  { name: "day-over", url: `/dashboard?date=${day(-2)}` },
  { name: "day-past-empty", url: `/dashboard?date=${day(-3)}` },
  { name: "day-planned", url: `/dashboard?date=${day(1)}`, screen: true },
  { name: "day-nothing-eaten", url: `/dashboard?date=${day(3)}`, screen: true },
  {
    name: "day-scrolled",
    url: "/dashboard",
    screen: true,
    act: async (page) => {
      await page.evaluate(() => window.scrollTo(0, 900));
      await expect(page.getByTestId("day-strip")).toHaveAttribute("aria-hidden", "false");
    },
  },
  {
    name: "day-open-parts",
    url: "/dashboard",
    act: async (page) => {
      await button(page, /^Why [\d,]+ kilocalories/).click();
      await button(page, "Toggle drink logger").click();
      await button(page, /^Log morning check-in/).click();
      await button(page, /^Drinks/).click();
      await page.getByTestId("meal-lunch").getByRole("button", { name: "Edit" }).click();
      await page.getByRole("button", { name: "Progress", exact: true }).click();
      await button(page, "Update weight").click();
    },
  },
  {
    name: "day-closed-dialog",
    url: `/dashboard?date=${day(0)}`,
    screen: true,
    act: async (page) => {
      await page.route("**/api/nutrition/close-day", (route) => route.fulfill({ json: { ok: true } }));
      await button(page, "Close day").click();
      await expect(page.getByRole("dialog", { name: "Day complete" })).toBeVisible();
    },
  },
  {
    name: "tour",
    url: "/dashboard",
    screen: true,
    act: async (page) => {
      await page.evaluate(() => localStorage.removeItem("me_tour_done"));
      await page.evaluate(() => sessionStorage.setItem("with_tour", "1"));
      await page.reload();
      await expect(page.getByTestId("tour-tooltip")).toBeVisible();
    },
  },
  { name: "meal", url: "/dashboard?meal=dinner" },
  {
    name: "meal-composed",
    url: "/dashboard?meal=dinner",
    act: async (page) => {
      await compose(page);
      await button(page, /^Compose meal/).click();
      await expect(button(page, "Log to Dinner")).toBeVisible();
      await page.evaluate(() => window.scrollTo(0, 0));
    },
  },
  {
    name: "meal-chosen",
    url: "/dashboard?meal=dinner",
    screen: true,
    act: async (page) => {
      await compose(page);
      await page.evaluate(() => window.scrollTo(0, 0));
    },
  },
  { name: "meal-eaten", url: "/dashboard?meal=lunch", screen: true },
  { name: "foods", url: "/foods", screen: true },
  {
    name: "foods-chosen",
    url: "/foods",
    act: async (page) => {
      await page.getByPlaceholder("Chicken breast, banana, rice...").fill("lentil");
      await button(page, /^Lentils, cooked/).click();
      await expect(button(page, /^Add to /)).toBeVisible();
    },
  },
  { name: "foods-custom", url: "/foods", screen: true, act: (page) => button(page, "Create custom").click() },
  ...["Profile", "Deficit mode", "Body comp", "Macros & Deficit", "Goals", "Activity", "Injury & Race", "Reminders", "Milestones", "Integrations"].map(section),
  { name: "onboard", url: "/onboard" },
  { name: "day-injury", url: "/dashboard", with: { injury: 20 }, act: status("injury") },
  { name: "day-race", url: "/dashboard", with: { race: 9 }, act: status("taper") },
  { name: "day-climate", url: "/dashboard", with: { climate: "altitude" }, act: status("climate") },
  {
    name: "day-status-all",
    url: "/dashboard",
    with: { injury: 3, climate: "heat" },
    act: (page) => page.getByTestId("status-setup-button").click(),
  },
  {
    name: "settings-injury-race-active",
    url: "/settings",
    with: { injury: 50, race: 1, climate: "heat" },
    act: async (page) => {
      await page.getByRole("button", { name: "Injury & Race" }).click();
      await expect(page.getByTestId("climate-adjustments")).toBeVisible();
    },
  },
  {
    name: "settings-injury-race-forms",
    url: "/settings",
    act: async (page) => {
      await page.getByRole("button", { name: "Injury & Race" }).click();
      await page.getByRole("button", { name: "Log injury" }).click();
      await page.getByRole("button", { name: "Set race" }).click();
    },
  },
  {
    name: "settings-reminders-on",
    url: "/settings",
    act: reminders("granted", { breakfast: "07:45", lunch: "12:30", close_day: "22:15" }),
  },
  { name: "settings-reminders-ask", url: "/settings", act: reminders("default", {}) },
  { name: "setup", url: "/setup" },
  { name: "setup-connecting", url: "/setup", act: garmin(null) },
  { name: "setup-connected", url: "/setup", act: garmin(TOKENS) },
  { name: "setup-refused", url: "/setup", act: garmin({ error: "The ticket was used before. Sign in again and copy the new address." }) },
  { name: "login", url: "/login" },
  { name: "not-found", url: "/there-is-no-such-page", broken: true },
  {
    name: "menu",
    url: "/dashboard",
    screen: true,
    only: "phone",
    act: (page) => page.getByRole("button", { name: "Open the menu" }).click(),
  },
];

test.describe("Pictures @pictures", () => {
  // A service worker would answer before a route of a test can.
  test.use({ serviceWorkers: "block" });
  test.beforeAll(() => mkdirSync(OUT, { recursive: true }));

  // The next picture starts from the same invented person, also when this one failed.
  test.afterEach(({ request }) => clear(request));

  for (const { size, width, height } of SCREENS) {
    for (const look of LOOKS.filter((l) => !l.only || l.only === size)) {
      test(`${look.name} ${size}`, async ({ page, request }) => {
        test.setTimeout(60_000);
        if (look.with) await set(request, look.with);
        await page.setViewportSize({ width, height });
        await page.addInitScript(() => {
          if (!sessionStorage.getItem("with_tour")) localStorage.setItem("me_tour_done", "1");
        });
        const errors = errorsOf(page);
        const response = await page.goto(look.url);
        expect(response?.status()).toBe(look.broken ? 404 : 200);
        await page.waitForLoadState("networkidle");
        await look.act?.(page, size);
        await page.waitForLoadState("networkidle");
        await expect(page.getByText(/^Loading/).locator("visible=true")).toHaveCount(0);
        if (!look.screen) await page.evaluate(() => window.scrollTo(0, 0));
        // The button of the development server is no part of the page.
        await page.addStyleTag({ content: "nextjs-portal { display: none !important } * { transition: none !important }" });
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: `${OUT}/${look.name}-${size}.png`, fullPage: !look.screen, caret: "hide" });

        expect.soft(await tooWide(page), "wider than the screen").toEqual([]);
        expect.soft(await faintWords(page), "hard to read").toEqual([]);
        expect.soft(errors, "errors of the page").toEqual([]);
      });
    }
  }
});

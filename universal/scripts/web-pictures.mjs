/**
 * Takes a picture of every screen of the app in a browser, at the size of a phone.
 *
 * It reads the web export in dist/ and answers every question of the app by itself, from the invented
 * data in pictures-data.ts, so no server runs. Each picture is also checked: the words that have to stand
 * there do, nothing is cut or wider than the screen, and the page has no error.
 *
 * A browser cannot show what only a phone has: the room of the clock and of the gesture bar, the keyboard,
 * the pull that reads a page again, the icon and the splash screen. app-pictures.yml also takes pictures
 * on an Android emulator for that.
 *
 *   EXPO_PUBLIC_API_URL=http://localhost:8081 npx expo export --platform web
 *   node scripts/web-pictures.mjs
 */
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { answers, plan } from "./pictures-data.ts";

const HOME = "http://localhost:8081";
const DIST = path.resolve(import.meta.dirname, "../dist");
const OUT = path.resolve(import.meta.dirname, "../pictures");
const PHONE = { width: 390, height: 844 };
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".ttf": "font/ttf", ".png": "image/png", ".ico": "image/x-icon", ".json": "application/json" };

/** A day with these meals eaten, and with what is left for the others. */
function day(eaten, more = {}) {
  const shares = { breakfast: 0.25, lunch: 0.34, dinner: 0.31, pre_sleep: 0.1 };
  const sum = (all) => all.reduce((a, b) => a + b, 0);
  const calories = sum(Object.values(eaten));
  const left = (key, done) => Math.max(0, Math.round(plan.targets[key] - done));
  const macros = { calories, protein: calories * 0.078, carbs: calories * 0.1, fat: calories * 0.032, fiber: calories * 0.014 };
  const remaining = Object.fromEntries(Object.entries(macros).map(([key, done]) => [key, left(key, done)]));
  const open = sum(Object.keys(shares).filter((s) => !(s in eaten)).map((s) => shares[s]));
  return {
    ...plan,
    eaten: macros,
    remaining,
    slotBudgets: Object.entries(shares).map(([slot, share]) =>
      slot in eaten ? { slot, ...macros, calories: eaten[slot] } : { slot, ...Object.fromEntries(Object.entries(remaining).map(([key, n]) => [key, Math.round((n * share) / open)])) },
    ),
    mealsBySlot: Object.fromEntries(Object.entries(eaten).map(([slot, kcal], i) => [slot, [{ id: i, calories: kcal, protein: kcal * 0.078, food_name: "Rice 180g, Lentils 150g, Tomatoes 120g" }]])),
    ...more,
  };
}
const PLAN = "/api/nutrition/plan";
const button = (page, name) => page.getByRole("button", { name }).locator("visible=true").first();
const press = (name) => (page) => button(page, name).click();
const section = (name, shows) => ({ name: `settings-${name.toLowerCase().replace(/[^a-z]+/g, "-")}`, url: "/settings", act: press(name), shows, whole: true });
const chosen = async (page) => {
  await page.getByPlaceholder("Chicken breast, banana, rice...").fill("chicken");
  await button(page, /^Chicken breast, cooked/).click();
};

/**
 * `shows` has to stand on the screen, `answers` replaces what the server says (a number is an error, null
 * is no answer at all), `act` is what somebody does first, and `whole` takes the page to its end.
 */
const LOOKS = [
  { name: "day", url: "/dashboard", shows: ["856 left", "Weekly wrap-up", "Week by week"], whole: true },
  { name: "day-screen", url: "/dashboard", shows: ["856 left"] },
  { name: "day-nothing-eaten", url: "/dashboard", answers: { [PLAN]: day({}) }, shows: ["2,140 left", "Breakfast is next, about 535"] },
  { name: "day-one-meal", url: "/dashboard", answers: { [PLAN]: day({ breakfast: 520 }) }, shows: ["1,620 left"] },
  { name: "day-all-eaten", url: "/dashboard", answers: { [PLAN]: day({ breakfast: 500, lunch: 720, dinner: 650, pre_sleep: 190 }) }, shows: ["80 left", "Every meal is done"] },
  { name: "day-over", url: "/dashboard", answers: { [PLAN]: day({ breakfast: 760, lunch: 940, dinner: 900, pre_sleep: 260 }) }, shows: ["720 over"] },
  { name: "day-closed", url: "/dashboard", answers: { [PLAN]: day({ breakfast: 500, lunch: 720, dinner: 650 }, { dayStatus: "closed" }) }, shows: ["This day is closed", "Reopen"], whole: true },
  { name: "day-skipped", url: "/dashboard", answers: { [PLAN]: day({ breakfast: 500 }, { skippedSlots: ["lunch"] }) }, shows: ["Skipped"], whole: true },
  {
    name: "day-scrolled",
    url: "/dashboard",
    act: async (page) => {
      await page.getByTestId("page").evaluate((el) => {
        el.scrollTop = 700;
      });
      await page.getByTestId("day-strip").waitFor();
    },
    shows: [", 1,284 of 2,140, 60%"],
  },
  {
    name: "day-open-parts",
    url: "/dashboard",
    act: async (page) => {
      await press(/^Why [\d,]+ kilocalories/)(page);
      await press("Plan a refeed")(page);
      await press("Run OFF")(page);
      await press("1,000 steps more")(page);
    },
    shows: ["Daily target", "Carb-heavy", "Run ON", "10,000"],
    whole: true,
  },
  { name: "day-close", url: "/dashboard", act: press("Close day"), shows: ["Close this day?", "Cancel"] },
  { name: "day-skip-answer", url: "/dashboard", act: (page) => page.getByRole("button", { name: "Skip" }).first().click(), shows: ["Dinner skipped", "Undo"] },
  { name: "day-narrow-phone", url: "/dashboard", size: { width: 320, height: 640 }, shows: ["856 left"], whole: true },
  { name: "menu", url: "/dashboard", act: press("Open the menu"), shows: ["Today", "Foods", "Settings"] },
  {
    name: "foods-from-a-meal",
    url: "/dashboard",
    act: async (page) => {
      await button(page, /^Dinner, next/).click();
      await page.getByText("Food library").locator("visible=true").waitFor();
    },
    shows: ["Which meal"],
    chosen: "Dinner",
  },
  { name: "foods", url: "/foods", shows: ["Food library", "Which meal"] },
  { name: "foods-found", url: "/foods", act: (page) => page.getByPlaceholder("Chicken breast, banana, rice...").fill("chicken"), shows: ["Chicken breast, cooked", "31P 0C 3.6F"] },
  { name: "foods-chosen", url: "/foods?slot=dinner", act: chosen, shows: ["Add to Dinner", "Show the other foods"], whole: true },
  {
    name: "foods-logged",
    url: "/foods?slot=dinner",
    act: async (page) => {
      await chosen(page);
      await press("10 g more")(page);
      await press("Add to Dinner")(page);
    },
    shows: ["Logged: Chicken breast, cooked 110 g"],
  },
  { name: "foods-custom", url: "/foods?slot=lunch", act: press("Create custom"), shows: ["Calories", "Add to Lunch"], whole: true },
  { name: "foods-no-answer", url: "/foods", answers: { "/api/food/search": 500 }, act: (page) => page.getByPlaceholder("Chicken breast, banana, rice...").fill("chicken"), shows: [`Could not read ${HOME} (HTTP 500).`] },
  section("Profile", ["Height", "Save changes", "Export CSV"]),
  section("Body comp", ["78.0 kg", "Jul 16"]),
  section("Macros & Deficit", ["Daily deficit", "g/kg"]),
  section("Goals", ["Gain muscle", "Target BF%"]),
  section("Activity", ["Daily step goal", "Lightly active"]),
  { name: "onboard", url: "/onboard", shows: ["Set Up Your Profile", "Calculate My Targets"], whole: true },
  {
    name: "onboard-missing-number",
    url: "/onboard",
    act: async (page) => {
      await page.getByRole("textbox", { name: "Age" }).fill("");
      await press("Calculate My Targets")(page);
    },
    shows: ["A number is missing."],
    whole: true,
  },
  { name: "welcome", url: "/dashboard", answers: { [PLAN]: 404 }, shows: ["Welcome to macro-engine", "Get started"] },
  { name: "no-server", url: "/dashboard", answers: { [PLAN]: null }, shows: ["The day did not load", "Retry"] },
  { name: "no-server-settings", url: "/settings", answers: { "/api/nutrition/profile": 500 }, shows: ["The settings did not load", "HTTP 500"] },
  { name: "loading", url: "/dashboard", answers: { [PLAN]: "wait" }, shows: ["Loading..."] },
  { name: "not-found", url: "/there-is-no-such-page", shows: ["Nothing in here", "404"] },
];

/** A file of the export. An address without an ending is a page, and an unknown one is the page for that. */
function file(address) {
  const exact = path.join(DIST, decodeURIComponent(address));
  if (existsSync(exact) && statSync(exact).isFile()) return exact;
  return existsSync(`${exact}.html`) ? `${exact}.html` : path.extname(address) ? null : path.join(DIST, "+not-found.html");
}

async function reply(route, other) {
  const { pathname } = new URL(route.request().url());
  if (!pathname.startsWith("/api/")) {
    const found = file(pathname);
    if (!found) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ body: readFileSync(found), contentType: TYPES[path.extname(found)] ?? "application/octet-stream" });
  }
  // A change is taken and nothing is kept.
  if (route.request().method() !== "GET") return route.fulfill({ json: { ok: true, status: "closed" } });
  const answer = pathname in other ? other[pathname] : answers[pathname];
  if (answer === "wait") return undefined;
  if (answer === null) return route.abort("connectionrefused");
  if (answer === undefined) return route.fulfill({ status: 404, json: { error: "There is no example for this" } });
  return typeof answer === "number" ? route.fulfill({ status: answer, json: { error: "An example error" } }) : route.fulfill({ json: answer });
}

/** The words that are cut, or that stick out of the screen and not out of a row that somebody can push. */
const cut = () => {
  const out = [];
  for (const el of document.querySelectorAll("body *")) {
    if (el.children.length > 0 || !el.textContent?.trim() || el.closest("script, style, noscript") || !el.checkVisibility()) continue;
    const box = el.getBoundingClientRect();
    if (box.width < 1) continue;
    let pushed = false;
    for (let up = el.parentElement; up; up = up.parentElement) pushed ||= ["auto", "scroll"].includes(getComputedStyle(up).overflowX) && up.scrollWidth > up.clientWidth + 1;
    if ((!pushed && (box.right > innerWidth + 1 || box.left < -1)) || (getComputedStyle(el).overflow === "hidden" && el.scrollWidth > el.clientWidth + 1)) out.push(el.textContent.trim().slice(0, 60));
  }
  return out;
};

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const wrong = [];
for (const look of LOOKS) {
  const context = await browser.newContext({ viewport: look.size ?? PHONE, deviceScaleFactor: 2, timezoneId: "UTC", locale: "en-US" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 300)));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(m.text().slice(0, 300)));
  try {
    // The example day is this one, shortly after lunch.
    await page.clock.setFixedTime(new Date("2026-07-16T14:30:00Z"));
    await page.route("**/*", (route) => reply(route, look.answers ?? {}));
    await page.goto(HOME + look.url);
    await page.getByRole("heading").locator("visible=true").first().waitFor({ timeout: 20_000 });
    if (look.answers?.[PLAN] !== "wait") await page.getByText("Loading...").locator("visible=true").waitFor({ state: "detached", timeout: 10_000 });
    await look.act?.(page);
    for (const words of look.shows) await page.getByText(words).locator("visible=true").first().waitFor({ timeout: 10_000 });
    if (look.chosen) await page.getByRole("button", { name: look.chosen, exact: true }).and(page.locator("[aria-selected=true]")).first().waitFor({ timeout: 5_000 });
    if (look.whole) {
      // The page scrolls inside the screen, so the screen grows until all of it is there.
      const height = await page.getByTestId("page").locator("visible=true").first().evaluate((el) => el.scrollHeight);
      await page.setViewportSize({ width: (look.size ?? PHONE).width, height });
    }
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300); // the last frame of something that opens
    errors.push(...(await page.evaluate(cut)).map((words) => `cut or out of the screen: ${words}`));
    const letters = await page.evaluate(() => Promise.all(["Archivo-450", "Archivo-650"].map(async (name) => (await document.fonts.load(`17px ${name}`)).length)));
    if (letters.includes(0)) errors.push("the letters of the app did not load");
  } catch (e) {
    errors.push(String(e.message).split("\n").slice(0, 3).join(" "));
  }
  await page.screenshot({ path: path.join(OUT, `${look.name}.png`), caret: "hide" });
  await context.close();
  console.log(`${errors.length ? "WRONG" : "ok   "} ${look.name}`);
  for (const e of errors) wrong.push(`${look.name}: ${e}`);
}
await browser.close();
if (wrong.length) {
  console.log(`\n${wrong.join("\n")}`);
  process.exit(1);
}

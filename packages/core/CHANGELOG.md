# Changelog

## 0.16.3

`wrapupTakeaway` begins every part of its sentence with a capital letter, like "Mixed week. Protein averaged 1.8 g/kg."

## 0.16.2

No rule and no number of the package changed. The comments, which also stand in the type files, are written for any reader, and the examples in the tests are invented.

## 0.16.1

`reconcile` spreads a weight change over every day between two weigh-ins.

- A day between two weigh-ins that is missing from the list (nothing is known about its burn) counts as an unlogged day. Before, the whole weight change was put on the days that were listed. With 1 kg gained over five days and one of them listed, that day read as 7,700 kcal too much instead of 1,540, and every day after the last weigh-in repeated it.
- A period in which every day was logged, or none is listed, no longer gives a rate of zero. The days after it read as days without any food. They now borrow from the nearest period that has a rate, and are `unknown` when there is none.

## 0.16.0

The energy in a kilogram of weight change can be the person's own.

- `energyDensity(weighIns, days)` measures it with `personalKcalPerKg` on the newest run of at least 28 logged days in a row (`OWN_DENSITY_MIN_DAYS`), and answers the usual 7,700 (`KCAL_PER_KG`) until there is one. It says which of the two it is, the days it was measured on, and how many logged days in a row there are so far. A day filled from the scale never counts, because its intake was solved with this same number. A day without a weigh-in takes its weight from the line between two weigh-ins at most 7 days apart.
- `reconcile` takes `{ kcalPerKg }` as a third argument and `computeDeficitFromGoal` takes `kcalPerKg`. Both keep 7,700 when it is left out.

## 0.15.0

The general parts of food entry are in the core, so an app gets recent meals, favourites, meal variations, undo, reminders, profile settings and a guided tour without writing their rules again.

- `recent-meals` is new. `recentMeals(rows, { today, slot })` and `recentMealsBySlot` rank the meals eaten in the last 14 days (`RECENT_MEAL_DAYS`) by how often and then how lately, at most 5 (`RECENT_MEAL_LIMIT`). A meal is the set of foods in it (`mealKey`), so the same plate with slightly different grams counts as one meal, and the latest time it was eaten is offered with its own items, macros and row id. The window ends on the day the caller passes, and a meal dated after it or marked planned is left out. A meal logged from a preset is known by its preset (`rowKey`), and a quick-add item by its name, since its id is made from the time.
- `favouriteIngredients(list)` gives the favourite ingredients by name, and `withFavourite(list, id, on)` sets one mark in a new list so a picker can show it at once and put the old list back if saving fails.
- `meal-variations` is new. A `VariationSet` holds side-by-side versions of one meal. `addVariation` copies the active one by default, `setActivePortions` edits only the active one, `removeVariation` never drops the last one and moves the active mark to a neighbour, and ids are never reused. `variationName` uses a typed name or the two foods with the most calories, `variationTotals` adds the portions, and `budgetDelta` says whether a variation is on its budget within 50 kcal (`VARIATION_TOLERANCE_KCAL`), over or under. At most four (`MAX_VARIATIONS`).
- `undo` is new. An `UndoStack` keeps up to five actions (`UNDO_MAX`) that can be taken back for 8 seconds (`UNDO_WINDOW_MS`). `takeUndo` hands back the newest live one, or one by id, and never the same one twice. The time is always passed in.
- `reminders` is new. `DEFAULT_REMINDERS` lists a weigh-in, the four meals and closing the day, all off. `mergeReminders` builds the full list from what was saved and ignores an unknown id or a bad time, `applyReminderChanges` checks a change before it is saved, and `upcomingReminders(reminders, now, { days, doneToday })` is the list of notifications a phone should schedule for the next days, without today's past ones or the ones already answered (a slot logged or skipped, a weigh-in, a closed day). Times are local wall-clock times and stay so across a clock change.
- `profile-settings` is new. `PROFILE_SETTINGS` gives each editable profile value its label, unit, range and step, and `validateProfilePatch(patch, { allowed, today })` refuses a value outside its range rather than clamping it, refuses a goal date that is not after the person's day, and answers an error per field.
- `tour` is new. `tourBoxPosition` places a guided tour's box next to its target, flips it to the other side when it does not fit, and keeps it inside the window so its buttons can always be reached. `tourMove` moves between steps.

## 0.14.0

- `guessCategory(name, macros?)` falls back to the macros per 100 g when the name matches nothing, through `autoCategorizeFood`, so a scanned product with an unhelpful name (a brand, a code) gets protein, carbs, fat, dairy, vegetable or fruit instead of the catch-all. The name still wins when it matches, and an unknown macro is never read as 0.
- `categoryFromMacros(macros)` is that fallback on its own, in the picker's categories. It answers null when a macro is unknown or the macros point nowhere.
- `quickAddDefaults` takes the proposal's macros as well and passes them on.

## 0.13.0

- `mealLogCsv(rows)` writes the meal log as CSV for a person to keep or hand to a dietitian. One line per meal with its date, slot, source, calories, protein, carbs, fat, fiber, notes, weighing method, time logged and its ingredients as "name (grams g)". Cells are quoted only when they hold a comma, a quote or a line break, and lines end in CRLF. A date given as a JavaScript Date keeps its own calendar day instead of moving to the day before in UTC.
- `csvCell` and `ingredientsText` are the two pieces it is built from.

## 0.12.0

A day nobody logged can carry the person's own estimate of what they ate.

- `DayIn.estimatedKcal` is that estimate. `reconcile` uses it as the day's intake in place of the spread rate, counts it as known in the interval's balance (so the weight change is spread over the other unlogged days), and marks the day `estimated`. An observed day ignores it, and with fewer than two weigh-ins an estimated day keeps its estimate where a spread day is unknown.
- `isEstimate(source)` says whether a day's intake is an estimate (`estimated`, `partial` or `extrapolated`) rather than what was logged, so a caller marks estimated days without listing the sources itself.

## 0.11.0

A product can be looked up by its barcode.

- `lookupBarcode(code)` reads one product from Open Food Facts (`/api/v2/product/{code}.json`) and returns it as the same `Proposal` the name search gives. A code Open Food Facts does not have is `not_found`, a product whose label has no calories is `no_nutrition`, and a network failure or a server error is thrown rather than reported as not found.
- `cleanBarcode(input)` keeps the digits of a scanned or typed code (7 to 14 of them) and drops spaces and hyphens. Leading zeros are left alone, because Open Food Facts adds them itself, and the check digit is not enforced, because some printed codes fail it.

## 0.10.1

- The explanation each injury module gives (`getInjuryModule(type).rationale`) is a plain sentence. It was written in shorthand ("Gelatin + vit C 30-60 min pre-rehab", "post-TBI"), which an app showing it passed on to the person reading it. Every supplement, dose, timing and citation is kept, and the labels and supplement lists are unchanged.

## 0.10.0

The drinks a hydration log offers and a day's effective water are in core, the caffeine allowance is judged on the day's caffeine, and core gives the body composition between two measurements and when to offer the screening.

- `BEVERAGES` lists water, coffee and tea with their usual serving and their caffeine per mL (coffee 95 mg and tea 47 mg in 250 mL). Alcoholic drinks stay in `DRINK_DATABASE`. `beverageCaffeineMg` gives the caffeine of a drink of any volume.
- `dayEffectiveHydration` adds a day's drinks (volume, ethanol, caffeine) and applies `effectiveHydration` once to the totals. The 500 mg caffeine allowance is a daily amount, so a caller that applied `effectiveHydration` to one cup at a time and added the results never reached it, however much coffee the day held.
- The hydration functions have core tests of their own.
- `bodyCompFromAnchor` gives the fat and fat-free mass at a weight, moved from a measured body fat along Forbes's partition in steps of at most 50 g. A single split at the measured fat mass is off by about 0.1 kg of fat for a 5 kg loss and 0.5 kg for a 10 kg loss, because the fat-free share grows as fat is lost. The result depends only on the measurement and the weight.
- `screeningDue` says whether the PHQ-2 and SCOFF screening should be offered on a date, when it was never offered or at least `SCREENING_INTERVAL_DAYS` (30) have passed since it last was. An answer and a skip both count as offered.

## 0.9.0

The deficit streak and the weight lost, which the milestones are judged on, are computed in core, so an app no longer copies them.

- `streak` is new. `computeStreak` gives the current and the longest run of consecutive days that met their deficit, less 100 kcal (`STREAK_SLACK_KCAL`), from closed days passed newest first. A day the caller leaves out is a calendar gap and ends a run, so a caller that trusts only some days (closed by a person, or with every meal logged) passes only those. It is the function the web app's streak route used, unchanged.
- `largestWeightDropKg` gives the most weight lost, the largest drop from a reading to any later one, rounded to 0.1 kg. The highest reading minus the lowest one, in any order, would report a gain from 70 kg to 75 kg as 5 kg lost.

## 0.8.0

Each diet mode now gives a day's calorie target, from one number per mode that the user may choose within the range the mode's own description states.

- `mode-calories` is new. `MODE_CALORIE_RULES` names each mode's number, its unit, its range and its default. These are a standard cut's daily deficit (0 to `MAX_DEFICIT`, default 500), an aggressive cut's (700 to 1200, default 800), a reverse diet's weekly step back (50 to 150 kcal a week, default 100), maintenance's and injured's offset from the TDEE (minus 5 to plus 5 percent, default 0) and a lean bulk's daily surplus (250 to 350, default 300).
- `validateModeSetting` says whether a number is allowed and, if not, why. `modeSetting` gives the number in force, the user's when allowed and the default otherwise.
- `plannedDeficitForMode` gives the day's planned deficit, negative for a surplus. A reverse diet starts from the deficit it began with and gives back one step in each week it has started, plans no surplus on the way down, and plans no deficit from its 42-day limit or when its start is unknown.
- `applyModeFloor` applies the energy floor for any mode. Aggressive uses the aggressive floor, injured the stricter injured floor (`injuredEaHardFloor`), and every other mode the standard one.

## 0.7.0

Weight trends are fitted over the dates of the weigh-ins, and the day-end target counts walking steps like the in-day target. The signatures of `detectPlateau`, `computeWeeklyRatePct` and `checkRateCap` change, so callers pass dated weigh-ins.

- `weight-trend` is new. `slopeKgPerDay` fits weight against calendar days, `spanDays` and `lastDays` read a list of weigh-ins by date, and `residualSumOfSquares` says how well one line fits them. Before, every trend treated each position in a list as one day, so five weigh-ins across a month read as five days and the weekly rate came out about six times too steep.
- `computeWeeklyRatePct(weighIns, currentWeightKg?)` and `checkRateCap(weighIns, ...)` take dated weigh-ins. A 7-day or 14-day window whose weigh-ins span less than half its days gives no rate (`null`), because a slope from two weigh-ins a day apart is mostly water. The status is the new `"unknown"` when the last 7 days give no rate.
- `detectPlateau(weighIns, opts)` takes dated weigh-ins and needs 21 days of them, at least 6. `daysStalled` is now the measured length of the recent stall (`stalledDays`), found by fitting one line or two with a break and keeping two only when BIC says they fit clearly better. A stall of 7 days or more is a plateau, and one shorter than 14 days is typed as water. Before, `daysStalled` was the number of points given, so water could never be returned.
- `computeActualTarget` takes `runSteps`, the steps the day's runs already count, and takes them out of the walking steps by the same rule as `computeStepCalories` (the new `neatSteps`). Without `runSteps` it gives the same result as before.

## 0.6.0

- `computeStepCalories` counts the steps as they are on a day without a run. Before, any count under 3000 was raised to 3000 on every day, so 1500 measured steps were counted as 3000. The 3000 floor now applies only when a run's steps are taken out, which is what it is for.
- `deficitColor` is `text-warning` for any deficit short of the goal and `text-danger` only when more was eaten than burned, so a day in deficit reads apart from a day that went over. Before, a deficit more than 100 kcal short of the goal was `text-danger` too. A day exactly even is `text-text-muted`.
- `computeDeficitFromGoal` also returns `required_deficit`, the daily deficit that reaches the goal by the target date with no cap. `daily_deficit` is still that number capped at 1200 kcal, for planning.

## 0.5.2

- A README for the npm page, and an MIT LICENSE file in the package.
- Every module added in 0.4.0 and 0.5.0 is also exported on its own path (for example `macro-engine-core/meal-slots`), like the older ones.

## 0.5.1

- `Ingredient.unit` accepts `null`, which is what a database or an API sends for an ingredient measured in grams. The functions already treated it as grams.

## 0.5.0

- `meal-protein`: per-meal protein judged against body weight (0.4 g/kg is the synthesis floor, 0.55 g/kg is more than a meal needs), with fixed grams when no weight is known. `checkPerMealProtein` takes an optional weight and follows the same rule when it has one.
- `meal-slots`: `slotBudgetByShare` and `SLOT_KCAL_SHARES`, so a meal's budget uses the same shares as the plan (breakfast 28%, lunch 25%, dinner 37%, pre-sleep 10%) over the slots still ahead.

## 0.4.0

New modules, moved from the soma app where they were first written (macro-engine#274):

- `weigh-in`: a weigh-in more than 3 kg from the median of its neighbours within 14 days is discarded as a typo.
- `portion-bands`: small, usual and large portions per ingredient, with a per-category fallback (`bandFor` takes your own table).
- `meal-quantity`: turns stated grams, counts, portion words, shares and bites into grams, and fits only the amounts nobody stated.
- `meal-fast-path`: reads a simple meal sentence without a model.
- `meal-plausibility`: scales guessed amounts back to the person's own slot and day ceilings. Stated amounts are never changed.
- `energy-reconcile` and `observed-day`: intake on days that were not logged, solved from the weight change between weigh-ins.
- `coverage`, `deficit-window`, `adherence`, `trend-ate`: logging coverage, deficit windows, weekly adherence and the intake a day shows.
- `engagement`: whether a week of nutrition data is complete enough to trust.
- `adaptive-input`: the deficit phase length and the day points for `computeAdaptiveTdee`.
- `meal-slots`: the clock slot, empty slots, the next meal slot, remaining slots and the slot budget.

## 0.3.1

Vegetable kcal-mismatch fix in ingredient research.

## 0.3.0

Quick-add and ranking helpers for ingredients.

## 0.2.0

Ingredient research.

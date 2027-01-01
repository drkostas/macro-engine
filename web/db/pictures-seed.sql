-- Sixty invented days for the pictures of the pages (tests/e2e/pictures.spec.ts), after test-seed.sql.
-- Nobody ate, weighed or trained any of this.

-- 80 kg, 2,200 kilocalories and 150 g of protein a day, and a goal in ten weeks.
UPDATE nutrition_profile
SET weight_kg = 80, height_cm = 178, age = 34, estimated_bf_pct = 20, target_bf_pct = 16, estimated_ffm_kg = 64,
    target_date = CURRENT_DATE + 70, daily_deficit = 450, step_goal = 9000, goal = 'lose'
WHERE id = 1;

DELETE FROM weight_log;
INSERT INTO weight_log (date, weight_grams, source_type, synced_at)
SELECT CURRENT_DATE - n, 1000 * (80 + 0.045 * n + 0.45 * sin(n * 1.7)), 'manual', NOW() - n * INTERVAL '1 day'
FROM generate_series(0, 75) n;

INSERT INTO analytics_weight_trend (date, weight_kg, avg_7d)
SELECT date, weight_grams / 1000, AVG(weight_grams / 1000) OVER (ORDER BY date ROWS 6 PRECEDING)
FROM weight_log;

INSERT INTO workout_enrichment (hevy_id, hr_source, calories, duration_s, hevy_title, workout_date)
SELECT 'example-' || n, 'daily', 230 + 15 * (n % 4), 3300, (ARRAY['Upper body', 'Lower body'])[1 + n % 2], CURRENT_DATE - 2 - 3 * n
FROM generate_series(0, 14) n;

-- The days behind today. Every sixth one misses the goal.
INSERT INTO nutrition_day (
  date, status, training_day_type, manual_override, target_calories, target_protein, target_carbs, target_fat, target_fiber,
  tdee_used, deficit_used, expected_steps, actual_calories, run_enabled
)
SELECT
  CURRENT_DATE - n, 'closed', (ARRAY['rest', 'gym', 'easy_run', 'gym_and_run'])[1 + n % 4], true, 2200, 150, 240, 70, 30,
  2650, 450, 9000, CASE WHEN n % 6 = 0 THEN 2460 ELSE 2080 + 17 * (n % 7) END, false
FROM generate_series(1, 60) n
ON CONFLICT (date) DO NOTHING;

-- Today and the days next to it have the same targets and are open.
INSERT INTO nutrition_day (
  date, status, training_day_type, manual_override, target_calories, target_protein, target_carbs, target_fat, target_fiber,
  tdee_used, deficit_used, expected_steps, run_enabled
)
SELECT CURRENT_DATE + n, 'active', 'rest', true, 2200, 150, 240, 70, 30, 2650, 450, 9000, false
FROM generate_series(0, 3) n
ON CONFLICT (date) DO UPDATE SET
  manual_override = true, target_calories = 2200, target_protein = 150, target_carbs = 240, target_fat = 70, target_fiber = 30,
  tdee_used = 2650, deficit_used = 450, expected_steps = 9000, run_enabled = false;

-- Three days ago nothing was written down, and two days ago was too much.
UPDATE nutrition_day SET status = 'active', actual_calories = 0 WHERE date IN (CURRENT_DATE - 3, CURRENT_DATE - 2);

CREATE TEMP TABLE food (name text, kcal real, p real, c real, f real, fi real);
INSERT INTO food VALUES
  ('Oats (dry)', 379, 13.2, 67.7, 6.5, 10.1), ('Greek Yogurt 2%', 73, 10, 3.6, 2, 0), ('Banana', 89, 1.1, 22.8, 0.3, 2.6),
  ('Peanut Butter', 588, 25.1, 20, 50, 6), ('Chicken Breast (raw)', 120, 22.5, 0, 2.6, 0), ('White Rice (raw)', 365, 7.1, 80, 0.7, 1.3),
  ('Broccoli (raw)', 34, 2.8, 7, 0.4, 2.6), ('Olive Oil', 884, 0, 0, 100, 0), ('Salmon (raw)', 208, 20.4, 0, 13.4, 0),
  ('Cottage Cheese 4%', 98, 11.1, 3.4, 4.3, 0);

CREATE TEMP TABLE eaten (days int, slot text, name text, grams real);
INSERT INTO eaten VALUES
  (0, 'breakfast', 'Oats (dry)', 80), (0, 'breakfast', 'Greek Yogurt 2%', 200), (0, 'breakfast', 'Banana', 118), (0, 'breakfast', 'Peanut Butter', 10),
  (0, 'lunch', 'Chicken Breast (raw)', 180), (0, 'lunch', 'White Rice (raw)', 90), (0, 'lunch', 'Broccoli (raw)', 150), (0, 'lunch', 'Olive Oil', 10),
  (-1, 'breakfast', 'Oats (dry)', 90), (-1, 'breakfast', 'Greek Yogurt 2%', 250), (-1, 'lunch', 'Chicken Breast (raw)', 200), (-1, 'lunch', 'White Rice (raw)', 100),
  (-1, 'dinner', 'Salmon (raw)', 200), (-1, 'dinner', 'White Rice (raw)', 80), (-1, 'dinner', 'Broccoli (raw)', 200), (-1, 'pre_sleep', 'Cottage Cheese 4%', 200),
  (-2, 'breakfast', 'Oats (dry)', 130), (-2, 'breakfast', 'Peanut Butter', 50), (-2, 'lunch', 'White Rice (raw)', 180), (-2, 'lunch', 'Olive Oil', 30),
  (-2, 'dinner', 'Salmon (raw)', 300), (-2, 'dinner', 'White Rice (raw)', 120), (-2, 'pre_sleep', 'Cottage Cheese 4%', 250);

INSERT INTO meal_log (date, meal_slot, source, items, calories, protein, carbs, fat, fiber)
SELECT
  CURRENT_DATE + e.days, e.slot, 'manual',
  jsonb_agg(jsonb_build_object(
    'name', e.name, 'grams', e.grams, 'calories', ROUND((kcal * grams / 100)::numeric), 'protein', ROUND((p * grams / 100)::numeric, 1),
    'carbs', ROUND((c * grams / 100)::numeric, 1), 'fat', ROUND((f * grams / 100)::numeric, 1), 'fiber', ROUND((fi * grams / 100)::numeric, 1)
  ) ORDER BY grams DESC),
  SUM(kcal * grams / 100), SUM(p * grams / 100), SUM(c * grams / 100), SUM(f * grams / 100), SUM(fi * grams / 100)
FROM eaten e JOIN food USING (name)
GROUP BY e.days, e.slot;

-- Tomorrow has a planned breakfast.
INSERT INTO meal_log (date, meal_slot, source, items, calories, protein, carbs, fat, fiber, planned)
SELECT CURRENT_DATE + 1, meal_slot, 'manual', items, calories, protein, carbs, fat, fiber, true
FROM meal_log WHERE date = CURRENT_DATE AND meal_slot = 'breakfast';

INSERT INTO drink_log (date, drink_type, name, quantity, quantity_ml, calories, carbs, alcohol_grams, fat_oxidation_pause_hours)
VALUES (CURRENT_DATE - 2, 'beer', 'Beer', 1, 330, 139, 11, 13, 2);

INSERT INTO preset_meals (id, name, items, meal_slot, total_calories, total_protein, total_carbs, total_fat, total_fiber, is_system)
VALUES ('example_bowl', 'Chicken and rice', '[{"ingredient_id":"white_rice_raw","grams":80}]', 'dinner', 540, 44, 66, 9, 5, false);

INSERT INTO usda_foods (fdc_id, description, data_type, calories, protein, carbs, fat, fiber)
VALUES
  (900001, 'Lentils, cooked, boiled, without salt', 'sr_legacy', 116, 9, 20.1, 0.4, 7.9),
  (900002, 'Lentils, raw', 'sr_legacy', 352, 24.6, 63.4, 1.1, 10.7),
  (900003, 'Lentil soup, canned, ready to serve', 'sr_legacy', 56, 3.8, 8.1, 1.1, 1.5)
ON CONFLICT DO NOTHING;

INSERT INTO user_milestones (milestone_id) VALUES ('first_meal'), ('first_close'), ('streak_7') ON CONFLICT DO NOTHING;

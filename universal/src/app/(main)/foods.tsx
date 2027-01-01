import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { logItem, logMeal, useFoodSearch, usePullRefresh, type FoodResult } from "../../lib/api";
import { today } from "../../lib/day";
import { toNumber } from "../../lib/profile";
import { number, SLOT_LABELS } from "../../look/day";
import { foodLayer, portion } from "../../look/food";
import { noAnswer } from "../../look/no-answer";
import { Page, useMessage } from "../../look/page";
import { Button, Choice, Facts, Field, Note, Round, Rows, TextLink } from "../../look/parts";
import { slotAt, SLOTS, type Slot } from "../../look/plan";
import { SandwichPicture } from "../../look/sandwich-picture";
import { Words } from "../../look/words";

const NOT_LOGGED = "This was not logged. Please try again.";
const same = (a: FoodResult, b: FoodResult) => a.id === b.id && a.db_source === b.db_source;

export default function FoodsScreen() {
  const router = useRouter();
  const [what, setWhat] = useState<"search" | "custom">("search");
  const [query, setQuery] = useState("");
  const { results, error, loading, refetch } = useFoodSearch(query);
  const refresh = usePullRefresh(refetch);
  const says = useMessage();
  const [logging, setLogging] = useState(false);

  // The address says which meal it is for, so a meal of the day can open this page with itself chosen.
  const asked = useLocalSearchParams<{ slot?: string }>().slot;
  const slot: Slot = SLOTS.find((s) => s === asked) ?? slotAt(new Date().getHours());
  const addTo = logging ? "Logging..." : `Add to ${SLOT_LABELS[slot]}`;

  async function log(sent: Promise<boolean>, words: string) {
    setLogging(true);
    const ok = await sent;
    setLogging(false);
    says.say(ok ? `Logged: ${words}` : NOT_LOGGED);
    return ok;
  }

  return (
    <Page
      here="/foods"
      title="Food library"
      refresh={refresh}
      says={says}
      head={
        <>
          <Words className="mt-2.5">Search the USDA foods and your own, or write down a food that is not in there.</Words>
          <View className="mt-6">
            <Choice options={[["search", "Search foods"], ["custom", "Create custom"]]} value={what} onChange={setWhat} />
          </View>
        </>
      }
    >
      <View className="gap-7 px-6 pb-14 pt-9">
        <Choice name="Which meal" options={SLOTS.map((s) => [s, SLOT_LABELS[s]] as const)} value={slot} onChange={(s) => router.setParams({ slot: s })} />
        {what === "search" ? (
          <View>
            <Field bare label="Search foods" placeholder="Chicken breast, banana, rice..." value={query} onChangeText={setQuery} returnKeyType="search" />
            {loading ? <Words tone="soft" className="mt-3">Searching...</Words> : null}
            {error ? (
              <View className="mt-5">
                <Note tone="alarm">{noAnswer(error)}</Note>
              </View>
            ) : null}
            {query.trim().length >= 2 && !loading && !error && results.length === 0 ? (
              <Words tone="soft" className="mt-4">
                No results. Try a different search or create a custom food.
              </Words>
            ) : null}
            <Found key={query.trim()} results={results} button={addTo} busy={logging} onLog={(food, grams) => log(logMeal(today(), slot, food, grams), `${food.name} ${grams} g`)} />
          </View>
        ) : (
          <Custom button={addTo} busy={logging} onLog={(item) => log(logItem(today(), slot, { ...item, grams: null }), `${item.name}, ${number(item.calories)} kcal`)} />
        )}
      </View>
    </Page>
  );
}

/** The foods that were found. Once one is chosen only that one stays, with its picture and its portion. */
function Found({ results, button, busy, onLog }: { results: FoodResult[]; button: string; busy: boolean; onLog: (food: FoodResult, grams: number) => Promise<boolean> }) {
  const [chosen, setChosen] = useState<FoodResult | null>(null);
  const [written, setWritten] = useState("100");
  const grams = Math.max(1, Math.round(toNumber(written) ?? 0));
  const food = chosen && results.find((f) => same(f, chosen));
  const now = food && portion(food, grams);
  const more = (n: number) => setWritten(String(Math.max(1, grams + n)));

  return (
    <>
      <View className="mt-2">
        <Rows>
          {(food ? [food] : results).map((f) => (
            <Pressable
              key={`${f.db_source}-${f.id}`}
              accessibilityRole="button"
              aria-selected={f === food}
              onPress={() => {
                setChosen(f === food ? null : f);
                setWritten(String(Math.round(f.serving_size_g || 100)));
              }}
              className="flex-row gap-3 py-3 active:opacity-70"
            >
              <View className={`mt-1 h-4 w-4 rounded ${f === food ? "bg-hot" : "border-2 border-soft"}`} />
              <View className="flex-1">
                <Words>{f.name}</Words>
                <Words size={15} tone="soft">
                  {`${f.brand ? `${f.brand}, ` : ""}${f.db_source === "custom" ? "your own" : "USDA"}, in 100 g ${number(f.calories)} kcal, ${f.protein}P ${f.carbs}C ${f.fat}F`}
                </Words>
              </View>
            </Pressable>
          ))}
        </Rows>
      </View>
      {food && now ? (
        <View>
          {results.length > 1 ? <TextLink label="Show the other foods" onPress={() => setChosen(null)} /> : null}
          <View className="mb-8 mt-5">
            <SandwichPicture name="The chosen food" goal={800} layers={[foodLayer(food, grams)]} />
          </View>
          <Words>{food.name}</Words>
          <View className="mb-6 mt-2 flex-row items-center gap-4">
            <View className="flex-1 flex-row items-center gap-2.5">
              <Field bare label="Grams" value={written} onChangeText={setWritten} keyboardType="numeric" style={{ width: 96, textAlign: "center" }} />
              <Words>g</Words>
            </View>
            <Round sign="less" says="10 g less" disabled={grams <= 1} onPress={() => more(-10)} />
            <Round sign="more" says="10 g more" onPress={() => more(10)} />
          </View>
          <View className="mb-7 border-t-[1.5px] border-line pt-5">
            <Facts
              facts={[
                { name: "Protein", value: String(now.protein), unit: "g" },
                { name: "Carbs", value: String(now.carbs), unit: "g" },
                { name: "Fat", value: String(now.fat), unit: "g" },
                { name: "Kcal", value: number(now.calories) },
              ]}
            />
          </View>
          <Button
            wide
            kind="hot"
            label={button}
            disabled={busy}
            onPress={async () => {
              if (await onLog(food, grams)) setChosen(null);
            }}
          />
        </View>
      ) : null}
    </>
  );
}

const NOTHING = { name: "", calories: "", protein: "", carbs: "", fat: "" };

/** A food that is in no list, written down for this one meal. */
function Custom({ button, busy, onLog }: { button: string; busy: boolean; onLog: (item: { name: string; calories: number; protein: number; carbs: number; fat: number }) => Promise<boolean> }) {
  const [food, setFood] = useState(NOTHING);
  const calories = toNumber(food.calories);
  const field = (key: keyof typeof NOTHING, label: string, example: string) => (
    <Field label={label} placeholder={example} value={food[key]} onChangeText={(text) => setFood((f) => ({ ...f, [key]: text }))} keyboardType={key === "name" ? "default" : "numeric"} />
  );
  return (
    <View className="gap-6">
      <View className="flex-row">{field("name", "Name", "Protein bar")}</View>
      <View className="flex-row gap-4">
        {field("calories", "Calories", "200")}
        {field("protein", "Protein (g)", "20")}
      </View>
      <View className="flex-row gap-4">
        {field("carbs", "Carbs (g)", "25")}
        {field("fat", "Fat (g)", "8")}
      </View>
      <Words tone="soft">The name and the calories are needed, the rest is up to you.</Words>
      <Button
        wide
        kind="hot"
        label={button}
        disabled={busy || !food.name.trim() || calories === null}
        onPress={async () => {
          const grams = (key: "protein" | "carbs" | "fat") => toNumber(food[key]) ?? 0;
          if (await onLog({ name: food.name.trim(), calories: Math.round(calories ?? 0), protein: grams("protein"), carbs: grams("carbs"), fat: grams("fat") })) setFood(NOTHING);
        }}
      />
    </View>
  );
}

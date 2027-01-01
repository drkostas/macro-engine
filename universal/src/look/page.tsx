import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Modal, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import colours from "./colours.json";
import { Button, TextLink } from "./parts";
import { SandwichPicture } from "./sandwich-picture";
import { Words } from "./words";

/** The words of the website's menu. */
const PAGES = [
  { href: "/dashboard", label: "Today" },
  { href: "/foods", label: "Foods" },
  { href: "/settings", label: "Settings" },
] as const;
type Place = (typeof PAGES)[number]["href"];

/** The name of the app, and the menu, which covers the whole screen. */
function Bar({ here, strip }: { here?: Place; strip?: ReactNode }) {
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const go = (href: Place) => {
    setOpen(false);
    router.navigate(href);
  };
  const line = (says: string, id: string, d: string, press: () => void) => (
    <View className="h-[68px] flex-row items-center justify-between px-6">
      <Pressable accessibilityRole="link" onPress={() => go("/dashboard")}>
        <Words size={18} strong>
          macro-engine
        </Words>
      </Pressable>
      <Pressable testID={id} accessibilityRole="button" accessibilityLabel={says} onPress={press} className="-m-3 p-3 active:opacity-70">
        <Svg width={24} height={20} viewBox="0 0 24 20">
          <Path d={d} stroke={colours.on} strokeWidth={2.2} />
        </Svg>
      </Pressable>
    </View>
  );
  return (
    <View className="absolute left-0 right-0 top-0 bg-plum" style={{ paddingTop: top }}>
      {line("Open the menu", "menu", "M0 6h24M0 14h24", () => setOpen(true))}
      {strip}
      <Modal visible={open} animationType="none" onRequestClose={() => setOpen(false)} statusBarTranslucent navigationBarTranslucent>
        <View className="flex-1 bg-plum" style={{ paddingTop: top }}>
          {line("Close the menu", "close-menu", "M4 2l16 16M20 2L4 18", () => setOpen(false))}
          <View className="mt-8 px-6">
            {PAGES.map(({ href, label }) => (
              <Pressable key={href} accessibilityRole="link" aria-selected={href === here} onPress={() => go(href)} className="py-3 active:opacity-70">
                <Words size={34} strong={href === here}>
                  {label}
                </Words>
              </Pressable>
            ))}
          </View>
        </View>
      </Modal>
    </View>
  );
}

interface Message {
  words: string;
  undo?: () => void;
}

/** A message that leaves by itself, with a way back when there is one. */
export function useMessage() {
  const [message, setMessage] = useState<Message | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const say = useCallback((words: string, undo?: () => void) => {
    clearTimeout(timer.current);
    setMessage({ words, undo });
    timer.current = setTimeout(() => setMessage(null), 5000);
  }, []);
  return { message, say, clear: () => setMessage(null) };
}

/** Where the numbers of the picture are out of sight. */
const AWAY = 420;

/** The frame of every screen: plum with the title and the picture, and the darker floor under it. */
export function Page({ here, title, alarm = false, head, children, refresh, strip, says }: {
  here?: Place;
  title: string;
  /** The title is about something that went over its limit. */
  alarm?: boolean;
  /** What stands on the plum under the title. */
  head?: ReactNode;
  children?: ReactNode;
  refresh?: { refreshing: boolean; onRefresh: () => void };
  /** A line that stays at the top while the picture is out of sight. */
  strip?: ReactNode;
  says?: ReturnType<typeof useMessage>;
}) {
  const { top, bottom } = useSafeAreaInsets();
  const [away, setAway] = useState(false);
  const message = says?.message;
  return (
    <View className={`flex-1 ${children ? "bg-floor" : "bg-plum"}`}>
      <ScrollView
        testID="page"
        className="flex-1"
        contentContainerStyle={{ flexGrow: 1, paddingBottom: bottom }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        scrollEventThrottle={100}
        onScroll={(e) => setAway(e.nativeEvent.contentOffset.y > AWAY)}
        refreshControl={refresh ? <RefreshControl {...refresh} tintColor={colours.on} colors={[colours.plum]} progressViewOffset={top + 68} /> : undefined}
      >
        {/* On an iPhone a pull shows what is above the page, and that is plum too. */}
        <View className="absolute left-0 right-0 top-[-900px] h-[900px] bg-plum" />
        <View className="bg-plum px-6 pb-7" style={{ paddingTop: top + 68 + 12 }}>
          <Words size={40} strong tone={alarm ? "alarm" : "on"} accessibilityRole="header">
            {title}
          </Words>
          {head}
        </View>
        {children}
      </ScrollView>
      <Bar here={here} strip={away ? strip : null} />
      {message ? (
        <View accessibilityRole="alert" className="absolute left-4 right-4 flex-row items-center justify-center gap-4 self-center rounded-xl bg-on px-[18px] py-2.5" style={{ bottom: 24 + bottom }}>
          <Words tone="ink" className="shrink">
            {message.words}
          </Words>
          {message.undo ? (
            <TextLink
              label="Undo"
              tone="ink"
              strong
              onPress={() => {
                message.undo?.();
                says.clear();
              }}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/** The bread is there before the food is. */
export function Waiting({ here }: { here: Place }) {
  return (
    <Page
      here={here}
      title="Loading..."
      head={
        <View className="pt-14">
          <SandwichPicture name="The page is loading" goal={1} layers={[]} empty="" />
        </View>
      }
    />
  );
}

/** A page that has nothing to show, the reason, and the one thing to do about it. */
export function Empty({ here, title, why, alarm = false, between, button, onPress }: { here?: Place; title: string; why: string; alarm?: boolean; between: string; button: string; onPress: () => void }) {
  return (
    <Page
      here={here}
      title={title}
      head={
        <>
          <Words tone={alarm ? "alarm" : "on"} className="mt-2.5">
            {why}
          </Words>
          <View className="mb-12 mt-7">
            <Button label={button} onPress={onPress} kind={alarm ? "plain" : "hot"} />
          </View>
          <SandwichPicture name="Bread with nothing in it" goal={1} layers={[]} empty={between} />
        </>
      }
    />
  );
}

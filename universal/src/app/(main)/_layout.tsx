import { Tabs } from "expo-router";
import colours from "../../look/colours.json";

/* The three pages stay open beside each other, so a search or a half-written form is still there when
   somebody comes back. The website's menu (look/page.tsx) goes between them, and no bar stands below. */
export default function MainLayout() {
  return (
    <Tabs tabBar={() => null} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colours.plum } }}>
      <Tabs.Screen name="dashboard" options={{ title: "Today" }} />
      <Tabs.Screen name="foods" options={{ title: "Foods" }} />
      <Tabs.Screen name="settings" options={{ title: "Settings" }} />
    </Tabs>
  );
}

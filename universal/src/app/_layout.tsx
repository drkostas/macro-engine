import "../global.css";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import colours from "../look/colours.json";
import { PLAIN, STRONG } from "../look/words";

export default function RootLayout() {
  const [ready, failed] = useFonts({
    [PLAIN]: require("../../assets/fonts/Archivo-450.ttf"),
    [STRONG]: require("../../assets/fonts/Archivo-650.ttf"),
  });
  // Without its letters the app still says everything, in the letters of the phone.
  if (!ready && !failed) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colours.plum } }} />
    </SafeAreaProvider>
  );
}

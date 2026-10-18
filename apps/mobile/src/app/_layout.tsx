import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerTitleAlign: "center" }}>
        <Stack.Screen name="index" options={{ title: "HayattaSim" }} />
        <Stack.Screen name="+not-found" options={{ title: "Sayfa bulunamadı" }} />
      </Stack>
    </SafeAreaProvider>
  );
}

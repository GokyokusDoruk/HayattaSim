import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { initI18n } from "@/i18n";
import { LanguageSwitcher } from "@/i18n/language-switcher";

export default function RootLayout() {
  const [i18nReady, setI18nReady] = useState(false);

  useEffect(() => {
    void initI18n().then(() => setI18nReady(true));
  }, []);

  // Kayıtlı dil okunana kadar (bir anlık) boş ekran: önce Türkçe görünüp İngilizceye zıplamasın.
  if (!i18nReady) return null;

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <AppStack />
    </SafeAreaProvider>
  );
}

function AppStack() {
  const { t } = useTranslation();
  return (
    <Stack screenOptions={{ headerTitleAlign: "center", headerRight: () => <LanguageSwitcher /> }}>
      <Stack.Screen name="index" options={{ title: t("common.appName") }} />
      <Stack.Screen name="+not-found" options={{ title: t("notFound.title") }} />
    </Stack>
  );
}

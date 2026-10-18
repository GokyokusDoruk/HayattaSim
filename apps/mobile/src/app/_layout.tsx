import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AuthProvider, useAuth } from "@/auth/auth-context";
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
      <AuthProvider>
        <AppStack />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

function AppStack() {
  const { t } = useTranslation();
  const { state } = useAuth();

  // Kayıtlı oturum sunucuya sorulurken boş ekran: giriş ekranı bir anlığına görünmesin.
  if (state.status === "loading") return null;
  const signedIn = state.status === "signedIn";

  // Giriş yapmamış oyuncu yalnızca giriş/kayıt ekranlarını görür; yapmışsa bunlara dönemez.
  return (
    <Stack screenOptions={{ headerTitleAlign: "center", headerRight: () => <LanguageSwitcher /> }}>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="index" options={{ title: t("common.appName") }} />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="login" options={{ title: t("auth.login.title") }} />
        <Stack.Screen name="register" options={{ title: t("auth.register.title") }} />
      </Stack.Protected>
      <Stack.Screen name="+not-found" options={{ title: t("notFound.title") }} />
    </Stack>
  );
}

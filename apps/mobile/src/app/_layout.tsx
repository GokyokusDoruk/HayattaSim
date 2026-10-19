import { professionRequired } from "@hayattasim/game-engine";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AuthProvider, useAuth } from "@/auth/auth-context";
import { CharacterProvider, useCharacter } from "@/character/character-context";
import { initI18n } from "@/i18n";
import { LanguageSwitcher } from "@/i18n/language-switcher";
import { Screen } from "@/layout/screen";
import { RealtimeProvider } from "@/realtime/realtime-context";
import { ErrorScreen } from "@/ui/error-screen";
import { Button, FormError } from "@/ui/form";

/** Bir ekran beklenmedik bir hatayla çökerse uygulama yerine hata ekranı görünür. */
export const ErrorBoundary = ErrorScreen;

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
        <CharacterProvider>
          <RealtimeProvider>
            <AppStack />
          </RealtimeProvider>
        </CharacterProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

function AppStack() {
  const { t } = useTranslation();
  const { state } = useAuth();
  const { state: character, reload } = useCharacter();

  // Kayıtlı oturum ya da karakter sunucuya sorulurken boş ekran: yanlış ekran bir anlığına görünmesin.
  if (state.status === "loading") return null;
  const signedIn = state.status === "signedIn";
  if (signedIn && character.status === "loading") return null;
  if (signedIn && character.status === "error") {
    return (
      <Screen>
        <FormError>{t("character.errors.network")}</FormError>
        <Button testID="character-retry" title={t("common.retry")} onPress={reload} />
      </Screen>
    );
  }
  const hasCharacter = character.status === "ready";
  const starting = hasCharacter && character.character.startingPointsPending;
  // 11. gün ve sonrasında meslek seçmemiş oyuncu ilk girişte meslek seçer (game-rules §5).
  const choosing =
    hasCharacter &&
    !starting &&
    professionRequired(character.character.birthDate, character.character.profession, new Date());

  // Giriş yapmamış oyuncu yalnızca giriş/kayıt ekranlarını görür; yapmışsa bunlara dönemez.
  // Bu sezon karakteri olmayan oyuncu önce karakterini oluşturur, sonra başlangıç puanını dağıtır;
  // yetişkinliğe geçince de mesleğini seçer.
  return (
    <Stack screenOptions={{ headerTitleAlign: "center", headerRight: () => <LanguageSwitcher /> }}>
      <Stack.Protected guard={signedIn && hasCharacter && !starting && !choosing}>
        <Stack.Screen name="index" options={{ title: t("common.appName") }} />
        <Stack.Screen name="skills" options={{ title: t("skills.title") }} />
        <Stack.Screen name="new-task" options={{ title: t("tasks.pickTitle") }} />
        <Stack.Screen name="friends" options={{ title: t("friends.title") }} />
        <Stack.Screen name="friend-requests" options={{ title: t("friends.incoming") }} />
        <Stack.Screen name="group-task" options={{ title: t("groupTasks.title") }} />
        <Stack.Screen name="trades" options={{ title: t("trades.title") }} />
        <Stack.Screen name="coins" options={{ title: t("coins.title") }} />
        <Stack.Screen name="quests" options={{ title: t("quests.title") }} />
        <Stack.Screen name="leaderboard" options={{ title: t("leaderboard.title") }} />
        <Stack.Screen
          name="leaderboard-archive"
          options={{ title: t("leaderboard.archive.title") }}
        />
        <Stack.Screen name="snapshot/[id]" options={{ title: t("leaderboard.archive.title") }} />
        <Stack.Screen name="messages" options={{ title: t("chat.listTitle") }} />
        <Stack.Screen name="chat/[id]" options={{ title: t("chat.title") }} />
        <Stack.Screen name="new-group" options={{ title: t("chat.groupTitle") }} />
        <Stack.Screen name="group/[id]" options={{ title: t("chat.groupInfoTitle") }} />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && choosing}>
        <Stack.Screen name="choose-profession" options={{ title: t("profession.title") }} />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && starting}>
        <Stack.Screen name="start-points" options={{ title: t("skills.start.title") }} />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && !hasCharacter}>
        <Stack.Screen name="create-character" options={{ title: t("character.create.title") }} />
      </Stack.Protected>
      {/* Hesap sayfası karakteri olmayan (yeni sezon) oyuncuya da açıktır. */}
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="account" options={{ title: t("account.title") }} />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="login" options={{ title: t("auth.login.title") }} />
        <Stack.Screen name="register" options={{ title: t("auth.register.title") }} />
        <Stack.Screen name="forgot-password" options={{ title: t("auth.forgot.title") }} />
        <Stack.Screen name="reset-password" options={{ title: t("auth.reset.title") }} />
      </Stack.Protected>
      <Stack.Screen name="+not-found" options={{ title: t("notFound.title") }} />
    </Stack>
  );
}

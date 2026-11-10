import { professionRequired } from "@hayattasim/game-engine";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { type ReactNode, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AuthProvider, useAuth } from "@/auth/auth-context";
import { CharacterProvider, useCharacter } from "@/character/character-context";
import { DailyEventRevealHost } from "@/events/daily-event-reveal-host";
import { PersonalGateProvider } from "@/events/personal-gate";
import { MessagesButton } from "@/chat/messages-button";
import { NewspaperButton, ProfileButton } from "@/nav/home-header";
import { PendingEventRedirect } from "@/nav/pending-event-redirect";
import { View } from "react-native";
import { BootSplash } from "@/splash/boot-splash";
import { ScreenFlash } from "@/effects/screen-flash";
import { initI18n } from "@/i18n";
import { IntroProvider, useIntro } from "@/intro/intro-context";
import { LanguageSwitcher } from "@/i18n/language-switcher";
import { Screen } from "@/layout/screen";
import { SocialProvider } from "@/social/social-context";
import { QuestsProvider } from "@/quests/quests-context";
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

  // Kayıtlı dil okunana kadar uygulama çizilmez (önce Türkçe görünüp İngilizceye zıplamasın);
  // bu sürede ve sonrasında açılış animasyonu görünür.
  const app = !i18nReady ? null : (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <ScreenFlash />
      <AuthProvider>
        <IntroGate>
          <CharacterProvider>
            <RealtimeProvider>
              <QuestsProvider>
                <SocialProvider>
                  <AppStack />
                </SocialProvider>
              </QuestsProvider>
            </RealtimeProvider>
          </CharacterProvider>
        </IntroGate>
      </AuthProvider>
    </SafeAreaProvider>
  );

  return (
    <>
      {app}
      <BootSplash ready={i18nReady} />
    </>
  );
}

/** Tanıtım kaydı hesaba göre tutulur; oturum açık hesabın kimliğini sağlayıcıya verir. */
function IntroGate({ children }: { children: ReactNode }) {
  const { state } = useAuth();
  return (
    <IntroProvider accountId={state.status === "signedIn" ? state.account.id : null}>
      {children}
    </IntroProvider>
  );
}

function AppStack() {
  const { t } = useTranslation();
  const { state } = useAuth();
  const { state: character, reload } = useCharacter();
  const { seen: introSeen } = useIntro();

  // Kayıtlı oturum ya da karakter sunucuya sorulurken boş ekran: yanlış ekran bir anlığına görünmesin.
  if (state.status === "loading") return null;
  const signedIn = state.status === "signedIn";
  if (signedIn && (character.status === "loading" || introSeen === null)) return null;
  if (signedIn && character.status === "error") {
    return (
      <Screen>
        <FormError>{t("character.errors.network")}</FormError>
        <Button testID="character-retry" title={t("common.retry")} onPress={reload} />
      </Screen>
    );
  }
  const hasCharacter = character.status === "ready";
  // Karakteri olmayan yeni oyuncu önce oyunu tanıtan ekranı görür, sonra karakterini oluşturur.
  const introducing = signedIn && !hasCharacter && !introSeen;
  const starting = hasCharacter && character.character.startingPointsPending;
  // 11. gün ve sonrasında meslek seçmemiş oyuncu ilk girişte meslek seçer (game-rules §5).
  const choosing =
    hasCharacter &&
    !starting &&
    professionRequired(character.character.birthDate, character.character.profession, new Date());

  // Giriş yapmamış oyuncu yalnızca giriş/kayıt ekranlarını görür; yapmışsa bunlara dönemez.
  // Bu sezon karakteri olmayan oyuncu önce karakterini oluşturur, sonra başlangıç puanını dağıtır;
  // yetişkinliğe geçince de mesleğini seçer.
  const playing = signedIn && hasCharacter && !starting && !choosing;
  return (
    <PersonalGateProvider enabled={playing}>
      {playing ? <PendingEventRedirect /> : null}
      {playing ? <DailyEventRevealHost /> : null}
      <Stack
        screenOptions={{ headerTitleAlign: "center", headerRight: () => <LanguageSwitcher /> }}
      >
        <Stack.Protected guard={playing}>
          <Stack.Screen
            name="index"
            options={{
              title: t("common.appName"),
              headerLeft: () => <ProfileButton />,
              headerTitle: () => <NewspaperButton />,
              headerRight: () => (
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <MessagesButton />
                  <LanguageSwitcher />
                </View>
              ),
            }}
          />
          <Stack.Screen name="profile" options={{ title: t("nav.profile") }} />
          <Stack.Screen name="skills" options={{ title: t("nav.skills") }} />
          <Stack.Screen name="events" options={{ title: t("nav.events") }} />
          <Stack.Screen name="new-task" options={{ title: t("tasks.pickTitle") }} />
          <Stack.Screen name="friend/[playerId]" options={{ title: t("friends.pageTitle") }} />
          <Stack.Screen name="group-task" options={{ title: t("groupTasks.title") }} />
          <Stack.Screen name="coins" options={{ title: t("coins.title") }} />
          <Stack.Screen name="shop" options={{ title: t("shop.title") }} />
          <Stack.Screen name="coin-shop" options={{ title: t("coins.shop.title") }} />
          <Stack.Screen name="leaderboard" options={{ title: t("leaderboard.title") }} />
          <Stack.Screen
            name="leaderboard-archive"
            options={{ title: t("leaderboard.archive.title") }}
          />
          <Stack.Screen name="snapshot/[id]" options={{ title: t("leaderboard.archive.title") }} />
          <Stack.Screen name="chat/[id]" options={{ title: t("chat.title") }} />
          <Stack.Screen name="messages" options={{ title: t("tabs.messages") }} />
          <Stack.Screen name="account" options={{ title: t("account.title") }} />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && choosing}>
          <Stack.Screen name="choose-profession" options={{ title: t("profession.title") }} />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && starting}>
          <Stack.Screen name="start-points" options={{ title: t("skills.start.title") }} />
        </Stack.Protected>
        <Stack.Protected guard={introducing}>
          <Stack.Screen name="intro" options={{ title: t("intro.title") }} />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && !hasCharacter && !introducing}>
          <Stack.Screen name="create-character" options={{ title: t("character.create.title") }} />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="login" options={{ title: t("auth.login.title") }} />
          <Stack.Screen name="register" options={{ title: t("auth.register.title") }} />
          <Stack.Screen name="forgot-password" options={{ title: t("auth.forgot.title") }} />
          <Stack.Screen name="reset-password" options={{ title: t("auth.reset.title") }} />
        </Stack.Protected>
        <Stack.Screen name="+not-found" options={{ title: t("notFound.title") }} />
      </Stack>
    </PersonalGateProvider>
  );
}

import { Tabs, useRouter, useSegments } from "expo-router";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { photoTabButton } from "@/backgrounds/photo-tab-button";
import { PersonalGateProvider, usePersonalGate } from "@/events/personal-gate";
import { MessagesButton } from "@/chat/messages-button";
import { useAuth } from "@/auth/auth-context";
import { LanguageSwitcher } from "@/i18n/language-switcher";

export const unstable_settings = { initialRouteName: "index" };

/**
 * Ana ekranın alt sekmeleri: İşler ve Yetenekler, Profil ve Arkadaşlar, Olaylar ve Görevler, Takas; mesajlar sağ üstteki simgeden açılır (Doruk, T56). Diğer
 * ekranlar (task seçimi, arkadaşlar, sohbet...) sekmelerin üstüne açılır.
 */
export default function TabsLayout() {
  return (
    <PersonalGateProvider>
      <TabBar />
    </PersonalGateProvider>
  );
}

/**
 * Bugünün seçimli eventi seçilmediyse oyuncu Eventler sekmesine yönlendirilir ve diğer sekmeler
 * seçim yapılana kadar kilitli kalır (Doruk, 2026-10-20).
 */
function TabBar() {
  const { t } = useTranslation();
  const router = useRouter();
  const segments = useSegments();
  const { pending } = usePersonalGate();
  const { state } = useAuth();
  const guest = state.status === "signedIn" && state.account.isGuest;
  const onEvents = segments[segments.length - 1] === "events";
  useEffect(() => {
    if (pending && !onEvents) router.replace("/events");
  }, [pending, onEvents, router]);
  const lock = (name: string) => ({
    tabPress: (e: { preventDefault(): void }) => {
      if (pending && name !== "events") e.preventDefault();
    },
  });
  const pendingItemStyle = {
    paddingTop: 0,
    paddingBottom: 0,
    ...(pending ? { opacity: 0.4 } : {}),
  };
  return (
    <Tabs
      screenOptions={{
        headerTitleAlign: "center",
        headerRight: () => (
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <MessagesButton />
            <LanguageSwitcher />
          </View>
        ),
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: "800",
          textShadowColor: "rgba(0,0,0,0.85)",
          textShadowRadius: 3,
          textShadowOffset: { width: 0, height: 1 },
        },
        tabBarActiveTintColor: "#ffffff",
        tabBarInactiveTintColor: "#f1f3f5",
        tabBarStyle: { height: 64, paddingTop: 0, paddingBottom: 0 },
        tabBarItemStyle: { paddingTop: 0, paddingBottom: 0 },
        tabBarIconStyle: { flex: 0, height: 2 },
      }}
    >
      <Tabs.Screen
        name="tasks"
        listeners={lock("tasks")}
        options={{
          tabBarButton: photoTabButton("tasks"),
          tabBarItemStyle: pendingItemStyle,
          title: t("tabs.tasksAndSkills"),
          headerTitle: t("common.appName"),
          tabBarLabel: t("tabs.short.tasks"),
          tabBarButtonTestID: "tab-tasks",
          tabBarIcon: () => <View style={{ width: 24, height: 2 }} />,
        }}
      />
      <Tabs.Screen
        name="index"
        listeners={lock("index")}
        options={{
          tabBarButton: photoTabButton("friends"),
          tabBarItemStyle: pendingItemStyle,
          title: t("tabs.homeAndFriends"),
          tabBarLabel: t("tabs.short.home"),
          headerTitle: t("common.appName"),
          tabBarButtonTestID: "tab-home",
          tabBarIcon: () => <View style={{ width: 24, height: 2 }} />,
        }}
      />
      <Tabs.Screen
        name="events"
        options={{
          tabBarButton: photoTabButton("quests"),
          lazy: false,
          title: t("tabs.eventsAndQuests"),
          headerTitle: t("common.appName"),
          tabBarLabel: t("tabs.short.events"),
          tabBarButtonTestID: "tab-events",
          tabBarIcon: () => <View style={{ width: 24, height: 2 }} />,
        }}
      />
      <Tabs.Screen
        name="trades"
        listeners={lock("trades")}
        options={{
          // Takas kayıtlı oyunculara aittir; misafirlerde sekme düğmesi çizilmez ("href" ile "tabBarButton"
          // birlikte kullanılamaz, bu yüzden href verilmez).
          tabBarButton: guest ? () => null : photoTabButton("trades"),
          tabBarItemStyle: guest ? { display: "none" } : pendingItemStyle,
          title: t("tabs.trades"),
          tabBarButtonTestID: "tab-trades",
          tabBarIcon: () => <View style={{ width: 24, height: 2 }} />,
        }}
      />
    </Tabs>
  );
}

import { Tabs, useRouter, useSegments } from "expo-router";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Text } from "react-native";

import { PersonalGateProvider, usePersonalGate } from "@/events/personal-gate";
import { LanguageSwitcher } from "@/i18n/language-switcher";

export const unstable_settings = { initialRouteName: "index" };

/**
 * Ana ekranın alt sekmeleri: soldan sağa Yetenek Ağacı, Tasklar, Ana Sayfa, Eventler, Görevler (Doruk, T35/T36/T39). Diğer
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
  const onEvents = segments[segments.length - 1] === "events";
  useEffect(() => {
    if (pending && !onEvents) router.replace("/events");
  }, [pending, onEvents, router]);
  const lock = (name: string) => ({
    tabPress: (e: { preventDefault(): void }) => {
      if (pending && name !== "events") e.preventDefault();
    },
  });
  const itemStyle = pending ? { opacity: 0.4 } : undefined;
  return (
    <Tabs
      screenOptions={{
        headerTitleAlign: "center",
        headerRight: () => <LanguageSwitcher />,
        tabBarLabelStyle: { fontSize: 12, fontWeight: "700" },
        tabBarActiveTintColor: "#11181c",
        tabBarStyle: { height: 64, paddingTop: 6, paddingBottom: 8 },
      }}
    >
      <Tabs.Screen
        name="skills"
        listeners={lock("skills")}
        options={{
          tabBarItemStyle: itemStyle,
          title: t("tabs.skills"),
          tabBarButtonTestID: "tab-skills",
          tabBarIcon: () => <Text style={{ fontSize: 18, lineHeight: 22 }}>🌳</Text>,
        }}
      />
      <Tabs.Screen
        name="tasks"
        listeners={lock("tasks")}
        options={{
          tabBarItemStyle: itemStyle,
          title: t("tabs.tasks"),
          tabBarButtonTestID: "tab-tasks",
          tabBarIcon: () => <Text style={{ fontSize: 18, lineHeight: 22 }}>📋</Text>,
        }}
      />
      <Tabs.Screen
        name="index"
        listeners={lock("index")}
        options={{
          tabBarItemStyle: itemStyle,
          title: t("tabs.home"),
          headerTitle: t("common.appName"),
          tabBarButtonTestID: "tab-home",
          tabBarIcon: () => <Text style={{ fontSize: 18, lineHeight: 22 }}>🏠</Text>,
        }}
      />
      <Tabs.Screen
        name="events"
        options={{
          lazy: false,
          title: t("tabs.events"),
          tabBarButtonTestID: "tab-events",
          tabBarIcon: () => <Text style={{ fontSize: 18, lineHeight: 22 }}>🎲</Text>,
        }}
      />
      <Tabs.Screen
        name="quests"
        listeners={lock("quests")}
        options={{
          tabBarItemStyle: itemStyle,
          title: t("tabs.quests"),
          tabBarButtonTestID: "tab-quests",
          tabBarIcon: () => <Text style={{ fontSize: 18, lineHeight: 22 }}>🎯</Text>,
        }}
      />
    </Tabs>
  );
}

import { Tabs, useRouter, useSegments } from "expo-router";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Text } from "react-native";

import { photoTabButton } from "@/backgrounds/photo-tab-button";
import { PersonalGateProvider, usePersonalGate } from "@/events/personal-gate";
import { useUnreadTotal } from "@/chat/use-unread";
import { useSocial } from "@/social/social-context";
import { LanguageSwitcher } from "@/i18n/language-switcher";

export const unstable_settings = { initialRouteName: "index" };

/**
 * Ana ekranın alt sekmeleri: soldan sağa Yetenek Ağacı, Tasklar, Ana Sayfa, Eventler, Görevler, Arkadaşlar, Takas, Mesajlar (Doruk, T35/T36/T39/T40). Diğer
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
  const unread = useUnreadTotal();
  const { incoming } = useSocial();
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
    paddingTop: 8,
    paddingBottom: 8,
    ...(pending ? { opacity: 0.4 } : {}),
  };
  return (
    <Tabs
      screenOptions={{
        headerTitleAlign: "center",
        headerRight: () => <LanguageSwitcher />,
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: "800",
          textShadowColor: "rgba(0,0,0,0.85)",
          textShadowRadius: 3,
          textShadowOffset: { width: 0, height: 1 },
        },
        tabBarActiveTintColor: "#ffffff",
        tabBarInactiveTintColor: "#f1f3f5",
        tabBarStyle: { height: 72, paddingTop: 0, paddingBottom: 0 },
        tabBarItemStyle: { paddingTop: 8, paddingBottom: 8 },
      }}
    >
      <Tabs.Screen
        name="skills"
        listeners={lock("skills")}
        options={{
          tabBarButton: photoTabButton("skills"),
          tabBarItemStyle: pendingItemStyle,
          title: t("tabs.skills"),
          tabBarLabel: t("tabs.short.skills"),
          tabBarButtonTestID: "tab-skills",
          tabBarIcon: () => <Text style={{ fontSize: 18, lineHeight: 22 }}>🌳</Text>,
        }}
      />
      <Tabs.Screen
        name="tasks"
        listeners={lock("tasks")}
        options={{
          tabBarButton: photoTabButton(null),
          tabBarItemStyle: pendingItemStyle,
          title: t("tabs.tasks"),
          tabBarButtonTestID: "tab-tasks",
          tabBarIcon: () => <Text style={{ fontSize: 18, lineHeight: 22 }}>📋</Text>,
        }}
      />
      <Tabs.Screen
        name="index"
        listeners={lock("index")}
        options={{
          tabBarButton: photoTabButton("profile"),
          tabBarItemStyle: pendingItemStyle,
          title: t("tabs.home"),
          tabBarLabel: t("tabs.short.home"),
          headerTitle: t("common.appName"),
          tabBarButtonTestID: "tab-home",
          tabBarIcon: () => <Text style={{ fontSize: 18, lineHeight: 22 }}>🏠</Text>,
        }}
      />
      <Tabs.Screen
        name="events"
        options={{
          tabBarButton: photoTabButton("events"),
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
          tabBarButton: photoTabButton("quests"),
          tabBarItemStyle: pendingItemStyle,
          title: t("tabs.quests"),
          tabBarButtonTestID: "tab-quests",
          tabBarIcon: () => <Text style={{ fontSize: 18, lineHeight: 22 }}>🎯</Text>,
        }}
      />
      <Tabs.Screen
        name="friends"
        listeners={lock("friends")}
        options={{
          tabBarButton: photoTabButton("friends"),
          tabBarItemStyle: pendingItemStyle,
          title: t("tabs.friends"),
          tabBarLabel: t("tabs.short.friends"),
          tabBarButtonTestID: "tab-friends",
          tabBarBadge: incoming > 0 ? incoming : undefined,
          tabBarIcon: () => <Text style={{ fontSize: 18, lineHeight: 22 }}>👫</Text>,
        }}
      />
      <Tabs.Screen
        name="trades"
        listeners={lock("trades")}
        options={{
          tabBarButton: photoTabButton("trades"),
          tabBarItemStyle: pendingItemStyle,
          title: t("tabs.trades"),
          tabBarButtonTestID: "tab-trades",
          tabBarIcon: () => <Text style={{ fontSize: 18, lineHeight: 22 }}>🔁</Text>,
        }}
      />
      <Tabs.Screen
        name="messages"
        listeners={lock("messages")}
        options={{
          tabBarButton: photoTabButton("messages"),
          tabBarItemStyle: pendingItemStyle,
          title: t("tabs.messages"),
          tabBarLabel: t("tabs.short.messages"),
          tabBarButtonTestID: "tab-messages",
          tabBarBadge: unread > 0 ? unread : undefined,
          tabBarIcon: () => <Text style={{ fontSize: 18, lineHeight: 22 }}>💬</Text>,
        }}
      />
    </Tabs>
  );
}

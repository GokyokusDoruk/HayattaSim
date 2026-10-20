import { Tabs } from "expo-router";
import { useTranslation } from "react-i18next";
import { Text } from "react-native";

import { LanguageSwitcher } from "@/i18n/language-switcher";

export const unstable_settings = { initialRouteName: "index" };

/**
 * Ana ekranın alt sekmeleri: soldan sağa Yetenek Ağacı, Tasklar, Ana Sayfa, Eventler (Doruk, T35/T36). Diğer
 * ekranlar (task seçimi, arkadaşlar, sohbet...) sekmelerin üstüne açılır.
 */
export default function TabsLayout() {
  const { t } = useTranslation();
  return (
    <Tabs
      screenOptions={{
        headerTitleAlign: "center",
        headerRight: () => <LanguageSwitcher />,
        tabBarLabelStyle: { fontSize: 13, fontWeight: "700" },
        tabBarActiveTintColor: "#11181c",
        tabBarStyle: { height: 64, paddingTop: 6, paddingBottom: 8 },
      }}
    >
      <Tabs.Screen
        name="skills"
        options={{
          title: t("tabs.skills"),
          tabBarButtonTestID: "tab-skills",
          tabBarIcon: () => <Text style={{ fontSize: 18, lineHeight: 22 }}>🌳</Text>,
        }}
      />
      <Tabs.Screen
        name="tasks"
        options={{
          title: t("tabs.tasks"),
          tabBarButtonTestID: "tab-tasks",
          tabBarIcon: () => <Text style={{ fontSize: 18, lineHeight: 22 }}>📋</Text>,
        }}
      />
      <Tabs.Screen
        name="index"
        options={{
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
    </Tabs>
  );
}

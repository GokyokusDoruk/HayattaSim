import { useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { useAuth } from "@/auth/auth-context";
import { AVATAR_EMOJI } from "@/character/avatars";
import { useCharacter } from "@/character/character-context";
import { useCoins } from "@/coins/use-coins";
import { useUnreadTotal } from "@/chat/use-unread";
import { LifeStrip } from "@/character/life-strip";
import { DailyEventBanner } from "@/events/daily-event-banner";
import { PersonalEventCard } from "@/events/personal-event-card";
import { Screen } from "@/layout/screen";
import { useLayout } from "@/layout/use-layout";
import { QuestsPanel } from "@/quests/quests-panel";
import { TaskSlots } from "@/tasks/task-slots";
import { useTradesLeft } from "@/trades/use-trades-left";
import { Button } from "@/ui/form";

// Ana ekran: task slotları; diğer bölümler sonraki fazlarda gelecek.
const PLACEHOLDER_CARDS = ["character", "social"] as const;

export default function HomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { state, logout } = useAuth();
  const { width, breakpoint, columns, gutter } = useLayout();
  const cardWidth = `${100 / columns}%` as const;
  const { state: characterState } = useCharacter();
  const firstName = state.status === "signedIn" ? state.account.firstName : "";
  const character = characterState.status === "ready" ? characterState.character : null;
  const unread = useUnreadTotal();
  const tradesLeft = useTradesLeft();
  const [coins, setCoins] = useCoins();
  const [questsKey, setQuestsKey] = useState(0);
  const refreshQuests = useCallback(() => setQuestsKey((k) => k + 1), []);

  return (
    <Screen
      header={
        character ? (
          <>
            <LifeStrip character={character} />
            <DailyEventBanner />
          </>
        ) : null
      }
    >
      <View style={styles.header}>
        {character ? <Text style={styles.avatar}>{AVATAR_EMOJI[character.avatarId]}</Text> : null}
        <Text testID="greeting" style={styles.title} accessibilityRole="header">
          {t("home.greeting", { name: character?.name ?? firstName })}
        </Text>
      </View>
      <Text style={styles.subtitle}>{t("home.subtitle")}</Text>
      <PersonalEventCard onActivity={refreshQuests} />
      <TaskSlots coins={coins} onCoins={setCoins} onActivity={refreshQuests} />
      <QuestsPanel refreshKey={questsKey} onCoins={setCoins} />
      <View style={styles.action}>
        <Button
          testID="open-skills"
          title={t("skills.open")}
          onPress={() => router.push("/skills")}
        />
        <Button
          testID="open-friends"
          title={t("friends.open")}
          variant="secondary"
          onPress={() => router.push("/friends")}
        />
        <Button
          testID="open-trades"
          title={
            tradesLeft === null
              ? t("trades.open")
              : tradesLeft > 0
                ? t("trades.openRemaining", { count: tradesLeft })
                : t("trades.openNoneLeft")
          }
          variant="secondary"
          onPress={() => router.push("/trades")}
        />
        <Button
          testID="open-coins"
          title={coins === null ? t("coins.title") : t("coins.open", { count: coins })}
          variant="secondary"
          onPress={() => router.push("/coins")}
        />
        <Button
          testID="open-leaderboard"
          title={t("leaderboard.open")}
          variant="secondary"
          onPress={() => router.push("/leaderboard")}
        />
        <Button
          testID="open-messages"
          title={unread > 0 ? t("chat.openUnread", { count: unread }) : t("chat.open")}
          variant="secondary"
          onPress={() => router.push("/messages")}
        />
      </View>
      <Text testID="layout-info" style={styles.meta}>
        {t("home.layoutInfo", {
          width: Math.round(width),
          breakpoint: t(`layout.breakpoint.${breakpoint}`),
          columns,
        })}
      </Text>
      <View style={[styles.grid, { marginHorizontal: -gutter / 2 }]}>
        {PLACEHOLDER_CARDS.map((card) => (
          <View key={card} style={{ width: cardWidth, padding: gutter / 2 }}>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{t(`home.cards.${card}.title`)}</Text>
              <Text style={styles.cardBody}>
                {t(`home.cards.${card}.body`, {
                  name: character?.name ?? "",
                  season: character?.seasonKey ?? "",
                })}
              </Text>
            </View>
          </View>
        ))}
      </View>
      <View style={styles.action}>
        <Button
          testID="open-account"
          title={t("account.open")}
          variant="secondary"
          onPress={() => router.push("/account")}
        />
        <Button
          testID="logout"
          title={t("auth.logout")}
          variant="secondary"
          onPress={() => void logout()}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { fontSize: 40 },
  title: { flexShrink: 1, fontSize: 32, fontWeight: "700", color: "#11181c" },
  subtitle: { fontSize: 18, color: "#11181c" },
  meta: { fontSize: 14, color: "#60646c" },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  card: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e0e1e6",
    gap: 6,
  },
  cardTitle: { fontSize: 18, fontWeight: "600", color: "#11181c" },
  cardBody: { fontSize: 15, color: "#60646c" },
  action: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});

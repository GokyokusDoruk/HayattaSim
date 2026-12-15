import { lifeStatus } from "@hayattasim/game-engine";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { useAuth } from "@/auth/auth-context";
import { type AccessoryDef, type AccessorySlot, accessoryById } from "@hayattasim/shared";
import { EquipmentStage } from "@/accessories/equipment-slots";
import { InventoryPanel } from "@/accessories/inventory-panel";
import { OutfitBar } from "@/accessories/outfit-bar";
import { SetBonusList } from "@/accessories/set-bonus-list";
import { upgradeSlots } from "@/accessories/upgrade-slots";
import { useAccessories } from "@/accessories/use-accessories";
import { AVATAR_EMOJI } from "@/character/avatars";
import { bodyKindOf } from "@/character/body-model";
import { Character3D } from "@/character/character-3d";
import { useCharacter } from "@/character/character-context";
import { useCoins } from "@/coins/use-coins";
import { PersonalEventCard } from "@/events/personal-event-card";
import { Screen } from "@/layout/screen";
import { useLayout } from "@/layout/use-layout";
import { useShowAccessory } from "@/realtime/realtime-context";
import { useTradesLeft } from "@/trades/use-trades-left";
import { Button } from "@/ui/form";

// Ana ekran: task slotları; diğer bölümler sonraki fazlarda gelecek.
const PLACEHOLDER_CARDS = ["character"] as const;

export function HomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { state, logout } = useAuth();
  const { width, breakpoint, columns, gutter } = useLayout();
  const cardWidth = `${100 / columns}%` as const;
  const { state: characterState } = useCharacter();
  const showAccessory = useShowAccessory();
  const accessories = useAccessories();
  const worn = Object.values(accessories.view?.equipped ?? {}).flatMap((id) => {
    const def = id ? accessoryById(id) : undefined;
    return def ? [def] : [];
  }) satisfies AccessoryDef[];
  const firstName = state.status === "signedIn" ? state.account.firstName : "";
  const guest = state.status === "signedIn" && state.account.isGuest;
  const character = characterState.status === "ready" ? characterState.character : null;
  const tradesLeft = useTradesLeft();
  const [coins] = useCoins();
  const [slot, setSlot] = useState<AccessorySlot | null>(null);

  return (
    <Screen>
      <View style={styles.header}>
        {character ? <Text style={styles.avatar}>{AVATAR_EMOJI[character.avatarId]}</Text> : null}
        <Text testID="greeting" style={styles.title} accessibilityRole="header">
          {t("home.greeting", { name: character?.name ?? firstName })}
        </Text>
      </View>
      <Text style={styles.subtitle}>{t("home.subtitle")}</Text>
      {character ? (
        <View style={styles.card}>
          <EquipmentStage
            equipped={accessories.view?.equipped ?? {}}
            upgrades={upgradeSlots(accessories.view?.owned ?? [], accessories.view?.equipped ?? {})}
            selected={slot}
            onSelect={(next) => setSlot((cur) => (cur === next ? null : next))}
          >
            <Character3D
              gender={character.gender}
              skinTone={character.skinTone}
              stage={lifeStatus(character.birthDate, new Date()).stage}
              worn={worn}
            />
          </EquipmentStage>
          <Text style={styles.cardTitle}>
            {t(
              `character.appearance.body.${bodyKindOf(lifeStatus(character.birthDate, new Date()).stage)}`,
            )}
          </Text>
          <SetBonusList equipped={accessories.view?.equipped ?? {}} />
          <OutfitBar accessories={accessories} />
          <InventoryPanel
            accessories={accessories}
            slot={slot}
            onMerged={(id) => showAccessory(id, "merged")}
          />
        </View>
      ) : null}
      <PersonalEventCard resultOnly />
      <View style={styles.action}>
        {guest ? null : (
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
            onPress={() => router.push({ pathname: "/messages", params: { segment: "trades" } })}
          />
        )}
        <Button
          testID="open-coins"
          title={coins === null ? t("coins.title") : t("coins.open", { count: coins })}
          variant="secondary"
          onPress={() => router.push("/coins")}
        />
        <Button
          testID="open-shop"
          title={t("shop.open")}
          variant="secondary"
          onPress={() => router.push("/shop")}
        />
        {guest ? null : (
          <Button
            testID="open-leaderboard"
            title={t("leaderboard.open")}
            variant="secondary"
            onPress={() => router.push("/leaderboard")}
          />
        )}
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
          title={guest ? t("auth.guest.logout") : t("auth.logout")}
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

import { type AccessorySlot, accessoryById } from "@hayattasim/shared";
import { type ReactNode, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Animated, Platform, Pressable, StyleSheet, Text, View } from "react-native";

import { RARITY_BG, RARITY_COLOR, rarityBorderStyle } from "./rarity-colors";

export const SLOT_ICON: Record<AccessorySlot, string> = {
  hat: "🎩",
  top: "👕",
  earring: "💎",
  ring: "📿",
  bottom: "👖",
  shoes: "👟",
  glasses: "👓",
  belt: "🥋",
  scarf: "🧣",
};

/** Sol sütun üstten alta, sağ sütun üstten alta: şapka ve gözlük yukarıda, ayakkabı aşağıda. */
const LEFT: readonly AccessorySlot[] = ["hat", "glasses", "earring", "ring", "top"];
const RIGHT: readonly AccessorySlot[] = ["scarf", "belt", "bottom", "shoes"];

function SlotButton({
  slot,
  equippedId,
  selected,
  upgrade,
  onPress,
}: {
  slot: AccessorySlot;
  equippedId: string | undefined;
  selected: boolean;
  /** Envanterde daha nadir bir eşya var: slot yanıp söner. */
  upgrade: boolean;
  onPress(): void;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === "en" ? "en" : "tr";
  const def = equippedId ? accessoryById(equippedId) : undefined;
  const blink = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!upgrade) return;
    const native = Platform.OS !== "web";
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(blink, { toValue: 1, duration: 650, useNativeDriver: native }),
        Animated.timing(blink, { toValue: 0, duration: 650, useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
      blink.setValue(0);
    };
  }, [upgrade, blink]);
  return (
    <Pressable
      testID={`slot-${slot}`}
      accessibilityRole="button"
      accessibilityLabel={t(`accessories.slot.${slot}`)}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.slot,
        def
          ? [{ backgroundColor: RARITY_BG[def.rarity] }, rarityBorderStyle(def.rarity)]
          : styles.empty,
        selected && styles.selected,
      ]}
    >
      {upgrade ? (
        <Animated.View
          testID={`slot-upgrade-${slot}`}
          pointerEvents="none"
          style={[styles.blink, { opacity: blink }]}
        />
      ) : null}
      <Text style={styles.icon}>{SLOT_ICON[slot]}</Text>
      <Text
        numberOfLines={1}
        style={[styles.label, def ? { color: RARITY_COLOR[def.rarity] } : null]}
      >
        {def ? def.name[lang] : t(`accessories.slot.${slot}`)}
      </Text>
    </Pressable>
  );
}

/**
 * Karakter modelinin iki yanında 9 aksesuar slotu (Doruk, 2026-12-07). Kuşanılan eşya slotta nadirlik
 * renginde görünür; slota basınca altta o slota uyan eşyalar açılır.
 */
export function EquipmentStage({
  equipped,
  upgrades,
  selected,
  onSelect,
  children,
}: {
  equipped: Partial<Record<AccessorySlot, string>>;
  /** Daha nadir eşyası olan slotlar (bkz. `upgradeSlots`). */
  upgrades: ReadonlySet<AccessorySlot>;
  selected: AccessorySlot | null;
  onSelect(slot: AccessorySlot): void;
  children: ReactNode;
}) {
  const column = (slots: readonly AccessorySlot[]) => (
    <View style={styles.column}>
      {slots.map((slot) => (
        <SlotButton
          key={slot}
          slot={slot}
          equippedId={equipped[slot]}
          selected={selected === slot}
          upgrade={upgrades.has(slot)}
          onPress={() => onSelect(slot)}
        />
      ))}
    </View>
  );
  return (
    <View testID="equipment-stage" style={styles.stage}>
      {column(LEFT)}
      <View style={styles.model}>{children}</View>
      {column(RIGHT)}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { flexDirection: "row", alignItems: "stretch", gap: 6 },
  column: { width: 76, justifyContent: "space-around", gap: 6 },
  model: { flex: 1, minWidth: 0 },
  slot: {
    alignItems: "center",
    gap: 2,
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: 12,
    borderWidth: 3,
  },
  empty: { borderColor: "#d7dae0", borderStyle: "dashed", backgroundColor: "#f6f7f9" },
  selected: { transform: [{ scale: 1.06 }], borderColor: "#11181c" },
  // Yanıp sönen altın hare: slotun üstünde, içeriği örtmeden.
  blink: {
    position: "absolute",
    top: -3,
    left: -3,
    right: -3,
    bottom: -3,
    borderRadius: 12,
    borderWidth: 3,
    borderColor: "#f5b700",
    backgroundColor: "rgba(245, 183, 0, 0.22)",
    boxShadow: [{ offsetX: 0, offsetY: 0, blurRadius: 12, spreadDistance: 2, color: "#f5b700" }],
  },
  icon: { fontSize: 22 },
  label: { fontSize: 10, fontWeight: "700", color: "#60646c", maxWidth: 66 },
});

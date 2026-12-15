import { type Equipped, accessorySetBonuses } from "@hayattasim/shared";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import type { useAccessories } from "./use-accessories";

/**
 * Kayıtlı kombinler (Doruk, 2026-12-15): 3 kart; her kartta parça sayısı, varsa en güçlü set bonusu,
 * "Giy" ve "Kaydet". Giyili kombin vurgulanır.
 */
export function OutfitBar({ accessories }: { accessories: ReturnType<typeof useAccessories> }) {
  const { t, i18n } = useTranslation();
  const [busy, setBusy] = useState<number | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const view = accessories.view;
  if (!view) return null;
  const lang = i18n.language.startsWith("en") ? "en" : "tr";

  const act = async (index: number, kind: "wear" | "save") => {
    setBusy(index);
    const next = await accessories.outfits[kind](index);
    setBusy(null);
    if (!next) return setNote(null);
    const n = index + 1;
    const skipped = "skipped" in next ? (next.skipped as number) : 0;
    setNote(
      kind === "save"
        ? t("accessories.outfits.saved", { n })
        : [
            t("accessories.outfits.worn", { n }),
            skipped ? t("accessories.outfits.skipped", { count: skipped }) : "",
          ]
            .filter(Boolean)
            .join(" "),
    );
  };

  return (
    <View testID="outfits" style={styles.box}>
      <Text style={styles.title}>{t("accessories.outfits.title")}</Text>
      <Text style={styles.hint}>{t("accessories.outfits.hint")}</Text>
      <View style={styles.row}>
        {view.outfits.map((outfit, index) => {
          const count = Object.keys(outfit).length;
          const current = count > 0 && sameOutfit(outfit, view.equipped);
          const best = accessorySetBonuses(outfit).find((s) => s.pct > 0);
          return (
            <View
              key={index}
              testID={`outfit-${index}`}
              style={[styles.card, current && styles.current]}
            >
              <Text style={styles.name}>{t("accessories.outfits.name", { n: index + 1 })}</Text>
              <Text style={styles.meta}>
                {count
                  ? t("accessories.outfits.pieces", { count })
                  : t("accessories.outfits.empty")}
              </Text>
              {best ? (
                <Text style={styles.set} numberOfLines={1}>
                  {best.name[lang]} +%{best.pct}
                </Text>
              ) : null}
              <View style={styles.actions}>
                <Small
                  testID={`outfit-${index}-wear`}
                  title={t("accessories.outfits.wear")}
                  disabled={count === 0 || current || busy !== null}
                  onPress={() => void act(index, "wear")}
                  primary
                />
                <Small
                  testID={`outfit-${index}-save`}
                  title={t("accessories.outfits.save")}
                  disabled={busy !== null}
                  onPress={() => void act(index, "save")}
                />
              </View>
            </View>
          );
        })}
      </View>
      {note ? (
        <Text testID="outfit-note" style={styles.note}>
          {note}
        </Text>
      ) : null}
    </View>
  );
}

function sameOutfit(a: Equipped, b: Equipped): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof Equipped>;
  for (const k of keys) if (a[k] !== b[k]) return false;
  return true;
}

function Small({
  title,
  onPress,
  disabled,
  primary,
  testID,
}: {
  title: string;
  onPress(): void;
  disabled: boolean;
  primary?: boolean;
  testID: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.btn,
        primary ? styles.btnPrimary : styles.btnSecondary,
        disabled && styles.off,
      ]}
    >
      <Text style={[styles.btnText, primary && styles.btnTextPrimary]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { gap: 6, paddingVertical: 4 },
  title: { fontSize: 15, fontWeight: "700", color: "#11181c" },
  hint: { fontSize: 13, color: "#60646c" },
  row: { flexDirection: "row", gap: 8 },
  card: {
    flex: 1,
    minWidth: 0,
    gap: 3,
    padding: 8,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#e3e5e8",
    backgroundColor: "#f8f9fa",
  },
  current: { borderColor: "#11181c", backgroundColor: "#ffffff" },
  name: { fontSize: 14, fontWeight: "700", color: "#11181c" },
  meta: { fontSize: 12, color: "#60646c" },
  set: { fontSize: 12, fontWeight: "600", color: "#2f6fe4" },
  actions: { flexDirection: "row", gap: 6, marginTop: 4 },
  btn: { flex: 1, alignItems: "center", paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  btnPrimary: { backgroundColor: "#11181c", borderColor: "#11181c" },
  btnSecondary: { backgroundColor: "#ffffff", borderColor: "#d7dae0" },
  off: { opacity: 0.4 },
  btnText: { fontSize: 13, fontWeight: "700", color: "#11181c" },
  btnTextPrimary: { color: "#ffffff" },
  note: { fontSize: 13, color: "#11181c" },
});

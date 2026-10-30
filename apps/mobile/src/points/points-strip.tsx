import { lifeStatus } from "@hayattasim/game-engine";
import { ATTRIBUTE_CATEGORIES, TASK_CATEGORIES, type TaskCategory } from "@hayattasim/shared";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Animated, Platform, Pressable, StyleSheet, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";
import { useCharacter } from "@/character/character-context";
import { CATEGORY_COLOR } from "@/skills/skills-panel";
import { skillRows } from "@/skills/skill-model";
import { fetchPoints, type PointsOverview } from "@/skills/skills-client";

/**
 * Oyuncunun sahip olduğu, harcamadığı puanlar (Doruk, 2026-10-20): çocuklukta Fiziksel, Zihinsel,
 * Finansal ve Mutluluk; sonrasında Din, İdeoloji ve Takım da. `refreshKey` değişince (ör. task
 * toplanınca) yenilenir; okunamazsa son bilinen değerler kalır.
 */
export function PointsStrip({ refreshKey = 0 }: { refreshKey?: number }) {
  const { t } = useTranslation();
  const { state } = useCharacter();
  const router = useRouter();
  const [points, setPoints] = useState<PointsOverview | null>(null);

  const load = useCallback(async () => {
    try {
      setPoints(await fetchPoints(authClient));
    } catch {
      // Son bilinen puanlar görünür kalır.
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  useEffect(() => {
    if (refreshKey > 0) void load();
  }, [refreshKey, load]);

  // Puanı o alanda bir yeteneği açmaya ya da geliştirmeye yetiyorsa düğme parlar (T67).
  const ready = useMemo(() => {
    const kinds = new Set<TaskCategory>();
    if (!points) return kinds;
    for (const row of skillRows(points)) {
      if (row.next?.affordable || row.levels.some((l) => l.canUpgrade)) kinds.add(row.wallet);
    }
    return kinds;
  }, [points]);

  if (!points) return null;
  const childhood =
    state.status !== "ready" ||
    lifeStatus(state.character.birthDate, new Date()).stage === "childhood";
  const kinds: readonly TaskCategory[] = childhood ? ATTRIBUTE_CATEGORIES : TASK_CATEGORIES;
  return (
    <View
      testID="points-strip"
      accessibilityRole="summary"
      accessibilityLabel={t("pointsStrip.label")}
      style={styles.strip}
    >
      {kinds.map((kind) => (
        <Item
          key={kind}
          testID={`points-${kind}`}
          label={t(`categories.${kind}`)}
          value={points.wallets[kind]}
          color={CATEGORY_COLOR[kind]}
          glow={ready.has(kind)}
          onPress={() =>
            router.setParams({ segment: "skills", category: kind, n: String(Date.now()) })
          }
        />
      ))}
      <Item
        testID="points-happiness"
        label={t("categories.happiness")}
        value={points.happiness}
        color="#c2255c"
      />
    </View>
  );
}

function Item({
  label,
  value,
  color,
  testID,
  glow = false,
  onPress,
}: {
  label: string;
  value: number;
  color: string;
  testID: string;
  /** Puan bir yeteneği açmaya ya da geliştirmeye yetiyor: düğme nabız gibi parlar. */
  glow?: boolean;
  /** Verilirse puana basınca o alanın yetenek ağacı açılır. */
  onPress?: () => void;
}) {
  const { t } = useTranslation();
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!glow) return;
    const native = Platform.OS !== "web";
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1100, useNativeDriver: native }),
        Animated.timing(pulse, { toValue: 0, duration: 1100, useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [glow, pulse]);
  const glowStyle = glow
    ? {
        backgroundColor: `${color}1f`,
        borderWidth: 3,
        boxShadow: [{ offsetX: 0, offsetY: 0, blurRadius: 14, spreadDistance: 2, color }],
      }
    : null;
  const content = (
    <>
      {glow ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.glow,
            {
              backgroundColor: color,
              opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.1, 0.4] }),
            },
          ]}
        />
      ) : null}
      <Text style={styles.label}>{label}</Text>
      <Text testID={testID} style={[styles.value, { color }]}>
        {value}
      </Text>
    </>
  );
  if (!onPress) return <View style={[styles.item, { borderColor: color }]}>{content}</View>;
  return (
    <Pressable
      testID={`${testID}-open`}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={glow ? t("pointsStrip.canSpend") : undefined}
      onPress={onPress}
      style={[styles.item, { borderColor: color }, glowStyle]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e0e1e6",
  },
  item: {
    minWidth: 76,
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  glow: { ...StyleSheet.absoluteFill, borderRadius: 8 },
  label: { fontSize: 12, color: "#60646c" },
  value: { fontSize: 17, fontWeight: "700" },
});

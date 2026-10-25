import { useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Animated, Easing, Modal, Platform, StyleSheet, Text, View } from "react-native";

import { playCue } from "@/effects/cues";
import { Button } from "@/ui/form";

import { EVENT_COLORS, type EventTone } from "./daily-event-model";
import type { DailyEventSize } from "@hayattasim/game-engine";

const CONFETTI_COLORS = ["#f5b700", "#e03131", "#1c7ed6", "#2f9e44", "#ae3ec9", "#f76707"];
const PIECES = 28;
const FALL_MS = 3200;
const SPIN_MS = 2400;

interface Props {
  tone: EventTone;
  size: DailyEventSize;
  name: string;
  lines: readonly string[];
  onClose(): void;
}

/**
 * Günün olayının ilk açılışı (Doruk, T59): kart yavaşça dönerek büyür; avantajlıysa konfeti ve
 * tatlı bir ses, dezavantajlıysa hafif kırmızı bir ışık ve kasvetli bir ses eşlik eder.
 */
export function DailyEventReveal({ tone, size, name, lines, onClose }: Props) {
  const { t } = useTranslation();
  const progress = useRef(new Animated.Value(0)).current;
  const colors = EVENT_COLORS[tone][size];
  const native = Platform.OS !== "web";

  useEffect(() => {
    playCue(tone === "good" ? "goodEvent" : "badEvent");
    Animated.timing(progress, {
      toValue: 1,
      duration: SPIN_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: native,
    }).start();
  }, [tone, progress, native]);

  const rotate = progress.interpolate({ inputRange: [0, 1], outputRange: ["-540deg", "0deg"] });
  const scale = progress.interpolate({ inputRange: [0, 1], outputRange: [0.1, 1] });

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View testID="daily-event-reveal" style={styles.backdrop}>
        {tone === "bad" ? (
          <View testID="daily-event-reveal-tint" pointerEvents="none" style={styles.tint} />
        ) : (
          <Confetti />
        )}
        <Animated.View
          style={[
            styles.card,
            {
              backgroundColor: colors.background,
              borderColor: colors.border,
              opacity: progress.interpolate({ inputRange: [0, 0.3], outputRange: [0, 1] }),
              transform: [{ rotate }, { scale }],
            },
          ]}
        >
          <Text style={styles.kicker}>
            {t("dailyEvent.label")} · {t(`dailyEvent.size.${size}`)} ·{" "}
            {t(`dailyEvent.tone.${tone}`)}
          </Text>
          <Text testID="daily-event-reveal-name" style={styles.name}>
            {name}
          </Text>
          {lines.map((line) => (
            <Text key={line} style={styles.effect}>
              {line}
            </Text>
          ))}
          <View style={styles.action}>
            <Button
              testID="daily-event-reveal-close"
              title={t("dailyEvent.reveal.close")}
              onPress={onClose}
            />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

/** Yukarıdan süzülüp dönen renkli kâğıt parçaları. */
function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: PIECES }, (_, i) => ({
        left: `${Math.round(((i * 37) % 100) + (i % 3))}%` as const,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length] as string,
        delay: (i % 7) * 260,
        spin: i % 2 === 0 ? "720deg" : "-720deg",
        value: new Animated.Value(0),
      })),
    [],
  );
  useEffect(() => {
    const runs = pieces.map((piece) =>
      Animated.timing(piece.value, {
        toValue: 1,
        duration: FALL_MS,
        delay: piece.delay,
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== "web",
      }),
    );
    Animated.parallel(runs).start();
    return () => runs.forEach((run) => run.stop());
  }, [pieces]);
  return (
    <View testID="daily-event-reveal-confetti" pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((piece, i) => (
        <Animated.View
          key={i}
          style={[
            styles.piece,
            {
              left: piece.left,
              backgroundColor: piece.color,
              opacity: piece.value.interpolate({
                inputRange: [0, 0.05, 0.9, 1],
                outputRange: [0, 1, 1, 0],
              }),
              transform: [
                {
                  translateY: piece.value.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-30, 900],
                  }),
                },
                {
                  rotate: piece.value.interpolate({
                    inputRange: [0, 1],
                    outputRange: ["0deg", piece.spin],
                  }),
                },
              ],
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  tint: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(224,49,49,0.28)",
  },
  card: {
    width: "100%",
    maxWidth: 420,
    padding: 22,
    borderRadius: 16,
    borderWidth: 2,
    gap: 6,
  },
  kicker: { fontSize: 12, fontWeight: "600", color: "#3c3f45", textTransform: "uppercase" },
  name: { fontSize: 24, fontWeight: "800", color: "#11181c" },
  effect: { fontSize: 16, color: "#11181c" },
  action: { marginTop: 12 },
  piece: { position: "absolute", top: 0, width: 10, height: 16, borderRadius: 2 },
});

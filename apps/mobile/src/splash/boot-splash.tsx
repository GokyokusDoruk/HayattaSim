import { useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";

import { i18n } from "@/i18n";

import { setSplashDone } from "./splash-store";

const BRAND = "DorukPlays";
/** Çubuk bu kadar sürede dolar (ms); görev barı gibi duraklayarak ilerler. */
const FILL_MS = 2600;
/** Hazır olmadan çubuk burada bekler; uygulama hazır olunca tamamlanır. */
const HOLD_AT = 0.92;
/** "Sunar" göründükten sonra açılış ekranının açık kalma süresi. */
const PRESENTS_HOLD_MS = 900;

/** İlerleme eğrisi: görev barı gibi hızlanıp yavaşlayan, kısa duraklamalı adımlar. */
function curve(t: number): number {
  const stops = [0.0, 0.18, 0.18, 0.46, 0.46, 0.71, 0.78, 1.0];
  const at = [0.0, 0.16, 0.28, 0.5, 0.58, 0.78, 0.86, 1.0];
  for (let i = 1; i < at.length; i += 1) {
    if (t <= at[i]!) {
      const span = (t - at[i - 1]!) / (at[i]! - at[i - 1]!);
      const eased = 1 - (1 - span) ** 2;
      return stops[i - 1]! + (stops[i]! - stops[i - 1]!) * eased;
    }
  }
  return 1;
}

function presentsText(): string {
  const lang = i18n.resolvedLanguage ?? globalThis.navigator?.language ?? "tr";
  return lang.toLowerCase().startsWith("en") ? "Presents" : "Sunar";
}

/**
 * Açılış animasyonu: görev barı gibi ilerleyen bir çubuk; çubuk doldukça "DorukPlays" harf harf
 * belirir, tamamlanınca altında "Sunar" çıkar, sonra ekran kaybolur. Uygulama (dil dosyaları)
 * hazır olana kadar çubuk %92'de bekler. Sayfa her yüklendiğinde bir kez gösterilir.
 */
export function BootSplash({ ready }: { ready: boolean }) {
  const [progress, setProgress] = useState(0);
  const [finished, setFinished] = useState(false);
  const [gone, setGone] = useState(false);
  const started = useRef(Date.now());
  const presents = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (finished) return;
    const id = setInterval(() => {
      const raw = Math.min(1, (Date.now() - started.current) / FILL_MS);
      const value = curve(raw);
      setProgress(ready ? value : Math.min(value, HOLD_AT));
      if (ready && raw >= 1) {
        setProgress(1);
        setFinished(true);
      }
    }, 40);
    return () => clearInterval(id);
  }, [ready, finished]);

  useEffect(() => {
    if (!finished) return;
    Animated.timing(presents, {
      toValue: 1,
      duration: 500,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start(() => {
      setTimeout(() => {
        Animated.timing(fade, { toValue: 0, duration: 450, useNativeDriver: false }).start(() => {
          setGone(true);
          setSplashDone(true);
        });
      }, PRESENTS_HOLD_MS);
    });
  }, [finished, presents, fade]);

  if (gone) return null;

  const letters = [...BRAND];
  const percent = Math.round(progress * 100);
  return (
    <Animated.View
      style={[styles.root, { opacity: fade }]}
      pointerEvents="auto"
      testID="boot-splash"
    >
      <View style={styles.center}>
        <Text style={styles.brand} accessibilityRole="header" accessibilityLabel={BRAND}>
          {letters.map((letter, i) => {
            const shown = Math.min(1, Math.max(0, progress * letters.length - i));
            return (
              <Text key={i} style={{ opacity: 0.08 + 0.92 * shown, color: "#ffd166" }}>
                {letter}
              </Text>
            );
          })}
        </Text>
        <Animated.Text
          style={[
            styles.presents,
            {
              opacity: presents,
              transform: [
                { translateY: presents.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) },
              ],
            },
          ]}
        >
          {presentsText()}
        </Animated.Text>
        <View
          style={styles.track}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: percent }}
        >
          <View style={[styles.fill, { width: `${percent}%` }]} />
          <View style={[styles.glow, { left: `${percent}%` }]} />
        </View>
        <Text style={styles.percent}>{finished ? "" : `${percent}%`}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    zIndex: 9999,
    backgroundColor: "#0b1220",
    alignItems: "center",
    justifyContent: "center",
  },
  center: { width: "78%", maxWidth: 420, alignItems: "center", gap: 14 },
  brand: { fontSize: 44, fontWeight: "800", letterSpacing: 1, textAlign: "center" },
  presents: { fontSize: 20, fontWeight: "600", color: "#cbd5e1", letterSpacing: 6 },
  track: {
    width: "100%",
    height: 12,
    borderRadius: 6,
    backgroundColor: "#1e293b",
    borderWidth: 1,
    borderColor: "#334155",
    overflow: "hidden",
    marginTop: 18,
  },
  fill: { height: "100%", backgroundColor: "#ffd166", borderRadius: 6 },
  glow: {
    position: "absolute",
    top: 0,
    width: 18,
    height: "100%",
    marginLeft: -12,
    backgroundColor: "rgba(255,255,255,0.55)",
    borderRadius: 6,
  },
  percent: { fontSize: 13, color: "#94a3b8", fontVariant: ["tabular-nums"] },
});

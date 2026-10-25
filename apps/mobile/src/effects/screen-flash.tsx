import { useEffect, useRef, useState } from "react";
import { Animated, Platform, StyleSheet } from "react-native";

import { type Cue, playCue } from "./cues";

export type FlashKind = "win" | "lose";

const COLORS: Record<FlashKind, string> = { win: "#1c7ed6", lose: "#e03131" };
/** Rengin en koyu anındaki saydamlığı: ekran okunur kalır. */
const PEAK = 0.38;

type Listener = (kind: FlashKind) => void;
const listeners = new Set<Listener>();

/** Tüm ekranı kısa süre boyar: zafer mavi, yenilgi kırmızı; sonra eski hâline döner (Doruk, T59). */
export function flashScreen(kind: FlashKind): void {
  for (const listener of listeners) listener(kind);
}

/** Task sonucu: zafer ya da yenilgi sesi ve ekran boyası birlikte. */
export function celebrateTask(succeeded: boolean): void {
  const cue: Cue = succeeded ? "win" : "lose";
  playCue(cue);
  flashScreen(cue);
}

/** Uygulamanın en üstünde durur; dokunuşları engellemez. */
export function ScreenFlash() {
  const opacity = useRef(new Animated.Value(0)).current;
  const [kind, setKind] = useState<FlashKind>("win");

  useEffect(() => {
    const listener: Listener = (next) => {
      setKind(next);
      opacity.stopAnimation();
      opacity.setValue(0);
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: PEAK,
          duration: 220,
          useNativeDriver: Platform.OS !== "web",
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 1100,
          useNativeDriver: Platform.OS !== "web",
        }),
      ]).start();
    };
    listeners.add(listener);
    return () => void listeners.delete(listener);
  }, [opacity]);

  return (
    <Animated.View
      testID={`screen-flash-${kind}`}
      pointerEvents="none"
      style={[styles.overlay, { backgroundColor: COLORS[kind], opacity }]}
    />
  );
}

const styles = StyleSheet.create({
  overlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 1000 },
});

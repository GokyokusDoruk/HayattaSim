import { useEffect, useRef } from "react";
import { Animated, Easing, type StyleProp, type ViewStyle } from "react-native";

import { progressFraction } from "./task-model";
import type { TaskRun } from "./tasks-client";

/**
 * Taskın soldan sağa uzayan gri dolgusu. Saniyede bir sıçramak yerine kalan sürenin tamamında
 * doğrusal olarak akar (Doruk, 2026-10-20); task değişirse ya da ekran yeniden açılırsa o anki
 * orandan devam eder. `active` false ise (task bitti) dolgu tam görünür.
 */
export function SmoothFill({
  run,
  active,
  style,
  testID,
  accessibilityLabel,
}: {
  run: Pick<TaskRun, "startedAt" | "endsAt">;
  active: boolean;
  style: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
}) {
  const fraction = useRef(new Animated.Value(progressFraction(run, Date.now()))).current;
  useEffect(() => {
    if (!active) {
      fraction.setValue(1);
      return;
    }
    const left = new Date(run.endsAt).getTime() - Date.now();
    fraction.setValue(progressFraction(run, Date.now()));
    if (left <= 0) {
      fraction.setValue(1);
      return;
    }
    const animation = Animated.timing(fraction, {
      toValue: 1,
      duration: left,
      easing: Easing.linear,
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [active, fraction, run.startedAt, run.endsAt]);
  const width = fraction.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] });
  return (
    <Animated.View
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      style={[style, { width }]}
    />
  );
}

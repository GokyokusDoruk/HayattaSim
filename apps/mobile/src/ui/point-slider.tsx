import { useRef, useState } from "react";
import { type GestureResponderEvent, StyleSheet, TextInput, View } from "react-native";

import { parseAmount, snapToStep } from "./point-math";

const THUMB = 28;

/**
 * Düz çizgi + üstünde sürüklenen top; yanındaki kutuya sayı da yazılabilir ve çubuk buna göre
 * oynar. `max` bu çubuğun alabileceği en büyük değerdir (diğerlerine verilen puandan kalan);
 * çizgi `total` ölçeğindedir, `max` aşılamaz. `readOnly` çubuk değeri başka yerden hesaplanıyorsa.
 */
export function PointSlider({
  value,
  total,
  max,
  step = 10,
  readOnly = false,
  onChange,
  testID,
  label,
}: {
  value: number;
  total: number;
  max: number;
  step?: number;
  readOnly?: boolean;
  onChange(value: number): void;
  testID: string;
  label: string;
}) {
  const [width, setWidth] = useState(0);
  const [draft, setDraft] = useState<string | null>(null);
  const trackWidth = useRef(0);
  const usable = Math.max(width - THUMB, 1);
  const left = total > 0 ? (Math.min(value, total) / total) * usable : 0;

  const move = (event: GestureResponderEvent) => {
    if (readOnly) return;
    const x = event.nativeEvent.locationX - THUMB / 2;
    const raw = (x / Math.max(trackWidth.current - THUMB, 1)) * total;
    onChange(snapToStep(raw, max, step));
  };

  return (
    <View style={styles.row}>
      <View
        testID={`${testID}-track`}
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min: 0, max: total, now: value }}
        onLayout={(e) => {
          trackWidth.current = e.nativeEvent.layout.width;
          setWidth(e.nativeEvent.layout.width);
        }}
        onStartShouldSetResponder={() => !readOnly}
        onMoveShouldSetResponder={() => !readOnly}
        onResponderGrant={move}
        onResponderMove={move}
        style={styles.trackArea}
      >
        <View pointerEvents="none" style={styles.line} />
        <View pointerEvents="none" style={[styles.fill, { width: left + THUMB / 2 }]} />
        <View
          pointerEvents="none"
          style={[styles.thumb, { left }, readOnly ? styles.thumbReadOnly : null]}
        />
      </View>
      <TextInput
        testID={testID}
        accessibilityLabel={label}
        keyboardType="number-pad"
        editable={!readOnly}
        value={draft ?? String(value)}
        onFocus={() => setDraft(String(value))}
        onChangeText={(text) => {
          setDraft(text);
          const amount = parseAmount(text);
          if (Number.isInteger(amount)) onChange(Math.min(amount, max));
        }}
        onBlur={() => setDraft(null)}
        style={[styles.input, readOnly ? styles.inputReadOnly : null]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  trackArea: { flex: 1, height: 44, justifyContent: "center" },
  line: { height: 4, borderRadius: 2, backgroundColor: "#d7dbe0" },
  fill: { position: "absolute", left: 0, height: 4, borderRadius: 2, backgroundColor: "#3e63dd" },
  thumb: {
    position: "absolute",
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: "#3e63dd",
    borderWidth: 3,
    borderColor: "#ffffff",
    shadowColor: "#000000",
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  thumbReadOnly: { backgroundColor: "#8b8d98" },
  input: {
    width: 84,
    height: 44,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: "#d7dbe0",
    borderRadius: 10,
    fontSize: 16,
    textAlign: "right",
    color: "#11181c",
    backgroundColor: "#ffffff",
  },
  inputReadOnly: { backgroundColor: "#f1f3f5", color: "#3c3f45" },
});

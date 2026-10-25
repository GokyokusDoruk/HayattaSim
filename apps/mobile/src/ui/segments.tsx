import { useLocalSearchParams } from "expo-router";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

export interface Segment {
  key: string;
  label: string;
  render: () => ReactNode;
}

/**
 * Birleşik sekmelerin üstündeki iki parçalı geçiş (ör. İşler | Yetenek Ağacı). Yalnızca seçili
 * parça çizilir. `?segment=<anahtar>` ile doğrudan bir parçada açılabilir (ör. bildirimden).
 */
export function Segments({ segments, testPrefix }: { segments: Segment[]; testPrefix: string }) {
  const { segment: requested, n: nonce } = useLocalSearchParams<{ segment?: string; n?: string }>();
  const first = segments[0]?.key ?? "";
  const [active, setActive] = useState(
    segments.some((s) => s.key === requested) ? (requested as string) : first,
  );
  // İstek her seferinde bir kez uygulanır; sonradan elle başka parçaya geçince geri sıçramaz.
  // `n` aynı parçayı yeniden istemek için değişen bir sayıdır (ör. puan şeridinden).
  const handled = useRef(`${requested}|${nonce}`);
  useEffect(() => {
    const stamp = `${requested}|${nonce}`;
    if (requested && handled.current !== stamp && segments.some((s) => s.key === requested)) {
      handled.current = stamp;
      setActive(requested);
    }
  });
  const current = segments.find((s) => s.key === active) ?? segments[0];
  return (
    <View style={styles.root}>
      <View style={styles.bar} accessibilityRole="tablist">
        {segments.map((s) => {
          const selected = s.key === active;
          return (
            <Pressable
              key={s.key}
              testID={`${testPrefix}-${s.key}`}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => setActive(s.key)}
              style={[styles.item, selected && styles.itemSelected]}
            >
              <Text style={[styles.label, selected && styles.labelSelected]}>{s.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.body}>{current?.render()}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#f6f7f9" },
  bar: {
    flexDirection: "row",
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e0e1e6",
  },
  item: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
    borderBottomWidth: 3,
    borderBottomColor: "transparent",
  },
  itemSelected: { borderBottomColor: "#11181c" },
  label: { fontSize: 15, fontWeight: "600", color: "#60646c" },
  labelSelected: { color: "#11181c" },
  body: { flex: 1 },
});

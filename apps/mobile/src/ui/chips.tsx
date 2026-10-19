import { Pressable, StyleSheet, Text, View } from "react-native";

/** Tek seçimli düğme sırası (ör. kategori, zorluk, puan türü). */
export function Chips<T extends string>({
  values,
  selected,
  label,
  testPrefix,
  onSelect,
}: {
  values: readonly T[];
  selected: T | null;
  label(value: T): string;
  testPrefix: string;
  onSelect(value: T): void;
}) {
  return (
    <View style={styles.chips} accessibilityRole="radiogroup">
      {values.map((value) => {
        const active = value === selected;
        return (
          <Pressable
            key={value}
            testID={`${testPrefix}-${value}`}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            hitSlop={4}
            onPress={() => onSelect(value)}
            style={[styles.chip, active && styles.chipActive]}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{label(value)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#d0d1d8",
    backgroundColor: "#ffffff",
  },
  chipActive: { backgroundColor: "#11181c", borderColor: "#11181c" },
  chipText: { fontSize: 15, color: "#11181c" },
  chipTextActive: { color: "#ffffff", fontWeight: "600" },
});

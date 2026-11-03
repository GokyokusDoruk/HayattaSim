import { Pressable, StyleSheet, Text, View } from "react-native";

/** Tek seçimli düğme sırası (ör. kategori, zorluk, puan türü). */
export function Chips<T extends string>({
  values,
  selected,
  label,
  testPrefix,
  disabled,
  onSelect,
}: {
  values: readonly T[];
  selected: T | null;
  label(value: T): string;
  testPrefix: string;
  /** Basılamayan (soluk) değerler, ör. işi süren kategori. */
  disabled?: readonly T[];
  onSelect(value: T): void;
}) {
  return (
    <View style={styles.chips} accessibilityRole="radiogroup">
      {values.map((value) => {
        const active = value === selected;
        const off = disabled?.includes(value) ?? false;
        return (
          <Pressable
            key={value}
            testID={`${testPrefix}-${value}`}
            accessibilityRole="radio"
            accessibilityState={{ checked: active, disabled: off }}
            aria-disabled={off}
            disabled={off}
            hitSlop={4}
            onPress={() => onSelect(value)}
            style={[styles.chip, active && styles.chipActive, off && styles.chipDisabled]}
          >
            <Text
              style={[
                styles.chipText,
                active && styles.chipTextActive,
                off && styles.chipTextDisabled,
              ]}
            >
              {label(value)}
            </Text>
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
  chipDisabled: { backgroundColor: "#f1f1f4", borderColor: "#e4e4e9" },
  chipTextDisabled: { color: "#a0a3ab" },
});

import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from "react-native";

/** Etiketli metin kutusu; hata varsa altında kırmızı yazar. */
export function TextField({
  label,
  hint,
  error,
  testID,
  ...input
}: TextInputProps & { label: string; hint?: string; error?: string | undefined; testID: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        testID={testID}
        accessibilityLabel={label}
        style={[styles.input, error ? styles.inputError : null]}
        placeholderTextColor="#8b8d98"
        {...input}
      />
      {error ? (
        <Text testID={`${testID}-error`} style={styles.error}>
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

export function Checkbox({
  label,
  checked,
  onChange,
  error,
  testID,
}: {
  label: string;
  checked: boolean;
  onChange(checked: boolean): void;
  error?: string | undefined;
  testID: string;
}) {
  return (
    <View style={styles.field}>
      <Pressable
        testID={testID}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        onPress={() => onChange(!checked)}
        style={styles.checkboxRow}
      >
        <View style={[styles.box, checked && styles.boxChecked]}>
          {checked ? <Text style={styles.tick}>✓</Text> : null}
        </View>
        <Text style={styles.checkboxLabel}>{label}</Text>
      </Pressable>
      {error ? (
        <Text testID={`${testID}-error`} style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export function Button({
  title,
  onPress,
  busy = false,
  disabled = false,
  variant = "primary",
  testID,
}: {
  title: string;
  onPress(): void;
  busy?: boolean;
  /** Soluk görünür, basılamaz. */
  disabled?: boolean;
  /** `danger`: geri alınamayan işlem (ör. hesabı silme). */
  variant?: "primary" | "secondary" | "danger";
  testID: string;
}) {
  const primary = variant !== "secondary";
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ busy, disabled: busy || disabled }}
      disabled={busy || disabled}
      onPress={onPress}
      style={[
        styles.button,
        variant === "danger" ? styles.danger : primary ? styles.primary : styles.secondary,
        busy && styles.busy,
        disabled && styles.disabled,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={primary ? "#ffffff" : "#11181c"} />
      ) : (
        <Text style={[styles.buttonText, !primary && styles.secondaryText]}>{title}</Text>
      )}
    </Pressable>
  );
}

/** Formun tamamına ait hata (ör. "e-posta veya şifre hatalı"). */
export function FormError({ children }: { children: ReactNode }) {
  return (
    <Text testID="form-error" accessibilityRole="alert" style={styles.formError}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontSize: 15, fontWeight: "600", color: "#11181c" },
  input: {
    borderWidth: 1,
    borderColor: "#d0d1d8",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: "#11181c",
    backgroundColor: "#ffffff",
  },
  inputError: { borderColor: "#ce2c31" },
  hint: { fontSize: 13, color: "#60646c" },
  error: { fontSize: 13, color: "#ce2c31" },
  checkboxRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  box: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: "#8b8d98",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ffffff",
  },
  boxChecked: { backgroundColor: "#11181c", borderColor: "#11181c" },
  tick: { color: "#ffffff", fontSize: 14, fontWeight: "700" },
  checkboxLabel: { fontSize: 15, color: "#11181c", flexShrink: 1 },
  button: {
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: "center",
    minHeight: 46,
    justifyContent: "center",
  },
  primary: { backgroundColor: "#11181c" },
  secondary: { backgroundColor: "#ffffff", borderWidth: 1, borderColor: "#d0d1d8" },
  danger: { backgroundColor: "#ce2c31" },
  busy: { opacity: 0.7 },
  disabled: { opacity: 0.45 },
  buttonText: { fontSize: 16, fontWeight: "600", color: "#ffffff" },
  secondaryText: { color: "#11181c" },
  formError: {
    fontSize: 15,
    color: "#ce2c31",
    backgroundColor: "#feebec",
    padding: 12,
    borderRadius: 10,
  },
});

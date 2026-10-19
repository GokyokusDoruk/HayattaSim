import { StyleSheet } from "react-native";

/** Giriş ve kayıt ekranlarının ortak görünümü. */
export const authStyles = StyleSheet.create({
  form: { width: "100%", maxWidth: 420, alignSelf: "center", gap: 16 },
  title: { fontSize: 28, fontWeight: "700", color: "#11181c" },
  note: { fontSize: 13, color: "#60646c" },
  switch: { fontSize: 15, color: "#60646c", textAlign: "center" },
  link: { color: "#0a7ea4", fontWeight: "600" },
  center: { textAlign: "center", fontSize: 15 },
  notice: {
    fontSize: 15,
    color: "#1f4d2e",
    backgroundColor: "#e9f6ec",
    padding: 12,
    borderRadius: 10,
  },
});

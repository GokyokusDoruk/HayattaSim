import { Link } from "expo-router";
import { StyleSheet, Text } from "react-native";

import { Screen } from "@/layout/screen";

export default function NotFoundScreen() {
  return (
    <Screen>
      <Text style={styles.title}>Bu sayfa yok.</Text>
      <Link href="/" style={styles.link}>
        Ana sayfaya dön
      </Link>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 20, fontWeight: "600", color: "#11181c" },
  link: { fontSize: 16, color: "#0a7ea4" },
});

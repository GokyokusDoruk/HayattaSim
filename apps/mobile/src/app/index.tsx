import { StyleSheet, Text, View } from "react-native";

import { Screen } from "@/layout/screen";
import { useLayout } from "@/layout/use-layout";

// Geçici giriş ekranı: yalnızca iskeletin ve duyarlı düzenin çalıştığını gösterir.
const PLACEHOLDER_CARDS = [
  { title: "Karakter", body: "Karakter oluşturma Faz 2'de gelecek." },
  { title: "Tasklar", body: "Task motoru Faz 4'te gelecek." },
  { title: "Sosyal", body: "Arkadaşlar ve mesajlar Faz 6'da gelecek." },
];

const BREAKPOINT_LABELS = { phone: "telefon", tablet: "tablet", desktop: "masaüstü" } as const;

export default function HomeScreen() {
  const { width, breakpoint, columns, gutter } = useLayout();
  const cardWidth = `${100 / columns}%` as const;

  return (
    <Screen>
      <Text style={styles.title}>HayattaSim</Text>
      <Text style={styles.subtitle}>Uygulama iskeleti hazır.</Text>
      <Text testID="layout-info" style={styles.meta}>
        Ekran: {Math.round(width)} px · {BREAKPOINT_LABELS[breakpoint]} düzeni · {columns} sütun
      </Text>
      <View style={[styles.grid, { marginHorizontal: -gutter / 2 }]}>
        {PLACEHOLDER_CARDS.map((card) => (
          <View key={card.title} style={{ width: cardWidth, padding: gutter / 2 }}>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{card.title}</Text>
              <Text style={styles.cardBody}>{card.body}</Text>
            </View>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 32, fontWeight: "700", color: "#11181c" },
  subtitle: { fontSize: 18, color: "#11181c" },
  meta: { fontSize: 14, color: "#60646c" },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  card: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e0e1e6",
    gap: 6,
  },
  cardTitle: { fontSize: 18, fontWeight: "600", color: "#11181c" },
  cardBody: { fontSize: 15, color: "#60646c" },
});

import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useLayout } from "./use-layout";

/**
 * Her ekranın ortak kabı: güvenli alan, kaydırma, ortalanmış ve genişliği sınırlı içerik.
 * `header` kaydırılmaz, ekranın üstünde sabit kalır (ör. yaşam dönemi şeridi).
 */
export function Screen({ children, header }: { children: ReactNode; header?: ReactNode }) {
  const { gutter, maxContentWidth } = useLayout();
  return (
    <SafeAreaView style={styles.safeArea}>
      {header}
      <ScrollView contentContainerStyle={[styles.scroll, { padding: gutter }]}>
        <View style={[styles.content, { maxWidth: maxContentWidth }]}>{children}</View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#f6f7f9" },
  scroll: { flexGrow: 1, alignItems: "center" },
  content: { width: "100%", gap: 16 },
});

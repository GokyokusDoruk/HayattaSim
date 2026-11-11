import type { ReactNode } from "react";
import { Modal, StyleSheet, Text, View } from "react-native";

import { useSplashDone } from "@/splash/splash-store";

/** Ekranın üstünde açılan onay kutusu (pop-up): başlık, içerik ve altta düğmeler. */
export function Dialog({
  visible,
  title,
  onClose,
  testID,
  children,
}: {
  visible: boolean;
  title: string;
  /** Geri tuşu ya da dışarı basınca. */
  onClose(): void;
  testID: string;
  children: ReactNode;
}) {
  const splashDone = useSplashDone();
  return (
    <Modal
      visible={visible && splashDone}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View testID={testID} style={styles.card} accessibilityViewIsModal>
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          {children}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    padding: 16,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.45)",
  },
  card: {
    width: "100%",
    maxWidth: 420,
    gap: 12,
    padding: 20,
    borderRadius: 16,
    backgroundColor: "#ffffff",
  },
  title: { fontSize: 20, fontWeight: "700", color: "#11181c" },
});

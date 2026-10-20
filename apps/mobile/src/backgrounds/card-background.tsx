import type { TaskCategory } from "@hayattasim/shared";
import { Image, type ImageStyle, Platform, StyleSheet, View } from "react-native";

import { CATEGORY_PHOTOS } from "./photos";

/** Aynı iş hep aynı fotoğrafı alsın diye şablon kimliğinden kararlı bir sıra çıkarır. */
export function photoIndex(key: string, count: number): number {
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return hash % count;
}

/** `#rrggbb` rengi verilen saydamlıkla `rgba(...)` yapar. */
export function withAlpha(hex: string, alpha: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** Yazılar okunsun diye fotoğrafın üstündeki renk tabakasının koyuluğu (Doruk, T52). */
export const TINT_ALPHA = 0.76;

/** Web'de `blurRadius` yok; bulanıklık CSS süzgeciyle verilir. */
const BLUR: ImageStyle =
  Platform.OS === "web"
    ? ({ filter: "blur(18px)", transform: [{ scale: 1.15 }] } as ImageStyle)
    : {};

/**
 * Kartın arkasına ana kategorinin fotoğrafını koyar; üstüne kartın rengi yarı saydam gelir.
 * Fotoğraf kırpılmaz: bütün hâliyle ortada durur, boş kalan yerleri bulanık kopyası doldurur.
 * Kartın ilk çocuğu olarak konur, kart `position: relative` kalır.
 */
export function CardBackground({
  category,
  seed,
  color,
  radius = 12,
}: {
  category: TaskCategory;
  seed: string;
  color: string;
  radius?: number;
}) {
  const photos = CATEGORY_PHOTOS[category];
  const source = photos[photoIndex(seed, photos.length)];
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: "hidden" }]}
    >
      {/* Alt katman: aynı fotoğrafın bulanık hâli kartı boydan boya doldurur. */}
      <Image
        source={source}
        resizeMode="cover"
        blurRadius={Platform.OS === "web" ? 0 : 18}
        style={[styles.fill, BLUR]}
      />
      {/* Üst katman: fotoğraf kırpılmadan, bütün hâliyle kartın ortasına oturur. */}
      <Image testID="card-photo" source={source} resizeMode="contain" style={styles.fill} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(color, TINT_ALPHA) }]} />
    </View>
  );
}

// Fotoğrafın kendi piksel boyutu kartı taşırmasın diye (özellikle web'de) boyut açıkça verilir.
const styles = StyleSheet.create({
  fill: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" },
});

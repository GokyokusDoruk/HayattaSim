import type { TaskCategory } from "@hayattasim/shared";
import { Image, StyleSheet, View } from "react-native";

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

/**
 * Kartın arkasına ana kategorinin fotoğrafını koyar; üstüne kartın rengi yarı saydam gelir.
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
      <Image
        testID="card-photo"
        source={source}
        resizeMode="cover"
        style={StyleSheet.absoluteFill}
      />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(color, TINT_ALPHA) }]} />
    </View>
  );
}

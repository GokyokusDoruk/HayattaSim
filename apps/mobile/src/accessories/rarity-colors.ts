import { ACCESSORY_RARITY_COLOR, type AccessoryRarity, COSMIC_GRADIENT } from "@hayattasim/shared";
import { Platform, type ViewStyle } from "react-native";

/**
 * 10 kademenin renkleri (Doruk, 2026-11-30): Hurda koyu gri, Sıradan açık gri, Seyrek yeşil, Nadir mavi,
 * Üstün turkuaz, Destansı mor, Efsanevi turuncu, Mitik kızıl, Kadim altın/siyah, Kozmik prizmatik.
 */
export const RARITY_COLOR = ACCESSORY_RARITY_COLOR;

/** Beyaz zeminde yazı rengi: açık gri ve altın okunmadığı için koyulaştırılır. */
export function rarityTextColor(rarity: AccessoryRarity): string {
  if (rarity === "common") return "#8a8a8a";
  if (rarity === "ancient") return "#b8860b";
  return ACCESSORY_RARITY_COLOR[rarity];
}

/** Kartın çerçevesi: kademe rengi; kadimde siyah-altın, kozmikte (web'de) gökkuşağı gradyanı. */
export function rarityBorderStyle(rarity: AccessoryRarity): ViewStyle {
  const color = ACCESSORY_RARITY_COLOR[rarity];
  if (rarity === "ancient") {
    return { borderColor: color, shadowColor: "#000", shadowOpacity: 0.5, shadowRadius: 4 };
  }
  if (rarity === "cosmic") {
    const glow: ViewStyle = {
      borderColor: color,
      shadowColor: color,
      shadowOpacity: 0.8,
      shadowRadius: 8,
    };
    if (Platform.OS !== "web") return glow;
    // Web: çerçeve prizmatik gradyan (border-image), çevresinde mor parıltı.
    return {
      ...glow,
      borderImage: `linear-gradient(135deg, ${COSMIC_GRADIENT.join(", ")}) 1`,
    } as ViewStyle;
  }
  return { borderColor: color };
}

import {
  ACCESSORY_RARITY_ACCENT,
  ACCESSORY_RARITY_BG,
  ACCESSORY_RARITY_COLOR,
  type AccessoryRarity,
} from "@hayattasim/shared";
import type { ViewStyle } from "react-native";

/**
 * 8 kademenin renkleri (Doruk, 2026-12-07): Çöp kül grisi, Sıradan saf beyaz, Az Bulunan zümrüt yeşili,
 * Nadir safir mavisi, Destansı ametist moru, Efsanevi kehribar turuncusu, Mitik yakut kırmızısı,
 * Egzotik antik altın (turkuaz vurgu).
 */
export const RARITY_COLOR = ACCESSORY_RARITY_COLOR;
export const RARITY_ACCENT = ACCESSORY_RARITY_ACCENT;
export const RARITY_BG = ACCESSORY_RARITY_BG;

/** Beyaz zeminde yazı rengi: beyaz ve açık gri okunmadığı için koyu tonu kullanılır. */
export function rarityTextColor(rarity: AccessoryRarity): string {
  if (rarity === "common") return "#475569";
  if (rarity === "junk") return "#6E6E6E";
  if (rarity === "exotic") return "#B8860B";
  return ACCESSORY_RARITY_COLOR[rarity];
}

/** Kartın çerçevesi: kademe rengi (beyaz sıradan çerçeve beyaz zeminde görünmez, koyu ton kullanılır). */
export function rarityBorderStyle(rarity: AccessoryRarity): ViewStyle {
  if (rarity === "common") return { borderColor: ACCESSORY_RARITY_BG.common };
  const color = ACCESSORY_RARITY_COLOR[rarity];
  if (rarity === "exotic") {
    return {
      borderColor: color,
      shadowColor: ACCESSORY_RARITY_ACCENT.exotic,
      shadowOpacity: 0.9,
      shadowRadius: 8,
    };
  }
  if (rarity === "mythic" || rarity === "legendary") {
    return { borderColor: color, shadowColor: color, shadowOpacity: 0.5, shadowRadius: 5 };
  }
  return { borderColor: color };
}

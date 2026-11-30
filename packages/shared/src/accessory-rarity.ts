// Aksesuar kademeleri ve renkleri: katalog ile kurallar arasında döngü olmasın diye ayrı dosya.

/**
 * Aksesuar nadirlikleri (Doruk, 2026-11-30): 10 kademe, düşükten yükseğe. Sıradan, nadir ve efsanevi
 * kataloğun asıl eşyalarıdır; diğer kademeler aynı eşyaların kademe rengine boyanmış hâlleridir
 * (accessory-catalog.ts). Son iki kademe (kadim, kozmik) neredeyse hiç düşmez: birleştirmeyle yapılır.
 */
export const ACCESSORY_RARITIES = [
  "junk",
  "common",
  "uncommon",
  "rare",
  "superior",
  "epic",
  "legendary",
  "mythic",
  "ancient",
  "cosmic",
] as const;
export type AccessoryRarity = (typeof ACCESSORY_RARITIES)[number];

/** Kademe renkleri (çerçeve, yazı ve boyanmış eşyaların ana rengi). Kozmik gökkuşağı gradyanıdır. */
export const ACCESSORY_RARITY_COLOR: Record<AccessoryRarity, string> = {
  junk: "#6E6E6E",
  common: "#D8D8D8",
  uncommon: "#4CAF50",
  rare: "#2196F3",
  superior: "#00BCD4",
  epic: "#9C27B0",
  legendary: "#FF9800",
  mythic: "#D32F2F",
  ancient: "#FFD700",
  cosmic: "#E040FB",
};

/** Kozmik kademenin prizmatik gradyan durakları (çerçeve ve 3B parıltı için). */
export const COSMIC_GRADIENT = ["#E040FB", "#536DFE", "#18FFFF", "#69F0AE", "#FFFF00", "#FF5252"];

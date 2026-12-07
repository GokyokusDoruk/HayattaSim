// Aksesuar kademeleri ve renkleri: katalog ile kurallar arasında döngü olmasın diye ayrı dosya.

/**
 * Aksesuar nadirlikleri (Doruk, 2026-12-07): 8 kademe, düşükten yükseğe. Sıradan, nadir ve efsanevi
 * kataloğun asıl eşyalarıdır; diğer kademeler aynı eşyaların kademe rengine boyanmış hâlleridir
 * (accessory-catalog.ts). Egzotik en üst kademedir; neredeyse hiç düşmez, birleştirmeyle de yapılır.
 */
export const ACCESSORY_RARITIES = [
  "junk",
  "common",
  "uncommon",
  "rare",
  "epic",
  "legendary",
  "mythic",
  "exotic",
] as const;
export type AccessoryRarity = (typeof ACCESSORY_RARITIES)[number];

/** Kademe renkleri (Doruk'un tablosu): ana renk eşyanın ve çerçevenin rengidir. */
export const ACCESSORY_RARITY_COLOR: Record<AccessoryRarity, string> = {
  junk: "#9D9D9D",
  common: "#F8FAFC",
  uncommon: "#22C55E",
  rare: "#3B82F6",
  epic: "#A855F7",
  legendary: "#F97316",
  mythic: "#EF4444",
  exotic: "#E6CC80",
};

/** Parlama / vurgu tonu: boyanmış eşyanın ikinci rengi ve kartın üst ışığı. */
export const ACCESSORY_RARITY_ACCENT: Record<AccessoryRarity, string> = {
  junk: "#C4C4C4",
  common: "#E2E8F0",
  uncommon: "#86EFAC",
  rare: "#93C5FD",
  epic: "#D8B4FE",
  legendary: "#FDBA74",
  mythic: "#FCA5A5",
  exotic: "#67E8F9",
};

/** Arka plan / çerçeve tonu: koyu zemin (rozet ve vurgulu yazı zemini). */
export const ACCESSORY_RARITY_BG: Record<AccessoryRarity, string> = {
  junk: "#2E2E2E",
  common: "#475569",
  uncommon: "#14532D",
  rare: "#1E3A8A",
  epic: "#581C87",
  legendary: "#7C2D12",
  mythic: "#7F1D1D",
  exotic: "#713F12",
};

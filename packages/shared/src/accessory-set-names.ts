// Set adları (2026-12-15, set bonusu): meslek setleri meslek adını, kimlik grubu setleri grubun adını
// taşır. Grup adları içerik kataloğundakiyle aynıdır (packages/content testi denetler).

type Name = { tr: string; en: string };

export const PROFESSION_SET_NAMES: Record<"WORKER" | "WHITE_COLLAR" | "ARTIST", Name> = {
  WORKER: { tr: "İşçi", en: "Worker" },
  WHITE_COLLAR: { tr: "Beyaz Yaka", en: "White Collar" },
  ARTIST: { tr: "Sanatçı", en: "Artist" },
};

export const IDENTITY_SET_NAMES: Record<string, Name> = {
  "identity-mesopotamian-root": { tr: "Mezopotamya Kökü", en: "Mesopotamian Root" },
  "identity-anunnaki-path": { tr: "Anunnaki Yolu", en: "Anunnaki Path" },
  "identity-solar-mysticism": { tr: "Güneş Gizenciliği", en: "Solar Mysticism" },
  "identity-galactic-athletic": { tr: "Galaktik İdman Yurdu", en: "Galaktik İdman Yurdu" },
  "identity-anatolia-demirspor": { tr: "Anadolu Örsspor", en: "Anadolu Örsspor" },
  "identity-metropol-united": { tr: "Metropol United", en: "Metropol United" },
  "identity-romantic-drama": { tr: "Romantik Dram Tutkunları", en: "Romantic Drama Enthusiasts" },
  "identity-scifi-dystopia": {
    tr: "Bilimkurgu & Distopya Yandaşları",
    en: "Sci-Fi & Cyberpunk Legion",
  },
  "identity-horror-thriller": {
    tr: "Korku & Gerilim Sendikası",
    en: "Horror & Thriller Syndicate",
  },
};

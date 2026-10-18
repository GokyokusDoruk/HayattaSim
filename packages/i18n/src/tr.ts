// Arayüz metinlerinin kaynağı Türkçedir; diğer diller bu yapıya birebir uymak zorundadır (bkz. en.ts).
export const tr = {
  common: {
    appName: "HayattaSim",
  },
  language: {
    label: "Dil",
  },
  home: {
    subtitle: "Uygulama iskeleti hazır.",
    layoutInfo: "Ekran: {{width}} px · {{breakpoint}} düzeni · {{columns}} sütun",
    cards: {
      character: { title: "Karakter", body: "Karakter oluşturma Faz 2'de gelecek." },
      tasks: { title: "Tasklar", body: "Task motoru Faz 4'te gelecek." },
      social: { title: "Sosyal", body: "Arkadaşlar ve mesajlar Faz 6'da gelecek." },
    },
  },
  layout: {
    breakpoint: {
      phone: "telefon",
      tablet: "tablet",
      desktop: "masaüstü",
    },
  },
  notFound: {
    title: "Sayfa bulunamadı",
    message: "Bu sayfa yok.",
    backHome: "Ana sayfaya dön",
  },
} as const;

/** Metin ağacının biçimi: aynı anahtarlar, yapraklarda herhangi bir metin. */
export type Messages<T = typeof tr> = {
  -readonly [K in keyof T]: T[K] extends string ? string : Messages<T[K]>;
};

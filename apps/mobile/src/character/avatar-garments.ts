import type { AccessoryDef } from "@hayattasim/shared";

/**
 * Aksesuar → gerçek kıyafet parçası eşlemesi. Parçalar MakeHuman (CC0) kıyafetleridir;
 * `tools/avatar/quaternius/fit.py` onları Quaternius gövdelerine oturtur ve deri ağırlıklarını aktarır.
 * Eşlemesi olmayan stiller (taç, hale, vizör...) eski kodla üretilen küçük parçalarla çizilir.
 */
export interface GarmentPlan {
  /** Kıyafet kümesindeki parça anahtarı (`cloth_<anahtar>`). */
  key: string;
  /** Tam vücut (takım elbise, cüppe, kostüm): alt giyimi ve iç çamaşırı altlığı gizler. */
  fullBody?: boolean;
  /** Kask, başlık, maske: saçı tamamen gizler (saç dışarı taşmasın). */
  hidesHair?: boolean;
  /** Yumuşak şapka: altında kısa saç gösterilir (uzun saç şapkadan taşmasın). */
  softHat?: boolean;
  /** Parlak (metal) malzeme. */
  metal?: boolean;
  /**
   * Altına giyilen gövde parçası: zırh parçası yalnızca omuzluk, kolluk ve dizliktir; göğsü bu
   * parça örter (bel kesimi de onun etek ucundan alınır).
   */
  under?: GarmentKey;
}

/** Kıyafet kümesinde bulunan tüm parça anahtarları (fit.py GARMENTS ile aynı). */
export const GARMENT_KEYS = [
  "tshirt",
  "polo",
  "sweater",
  "suit",
  "armor",
  "robe",
  "tunic",
  "cargo",
  "wool",
  "shorts",
  "vikingpants",
  "shoe",
  "boot",
  "dress",
  "fedora",
  "cap",
  "cloche",
  "helmet",
  "hood",
  "mask",
] as const;
export type GarmentKey = (typeof GARMENT_KEYS)[number];

/**
 * Katman sırası: derinlik ofseti (birim). Kumaş deriye ya da alttaki giysiye milimetre mesafede
 * kalınca titreşip delik gibi görünmesin diye dıştaki katman hep öne çizilir
 * (deri < ayakkabı < pantolon < üst giysi).
 */
export function layerOf(key: string): number {
  if (["shoe", "boot", "dress"].includes(key)) return 1;
  if (["cargo", "wool", "shorts", "vikingpants"].includes(key)) return 2;
  if (["tshirt", "polo", "sweater", "armor", "tunic", "suit", "robe"].includes(key)) return 3;
  return 1;
}

/** Bacak hareketini kısıtlayan uzun parçalar ve kısıt oranı. */
export const LONG_GARMENTS: readonly string[] = ["robe", "tunic"];
export const LONG_LEG_SCALE = 0.35;

const HAT: Record<string, GarmentPlan | null> = {
  helmet: { key: "helmet", hidesHair: true, metal: true },
  welder: { key: "mask", hidesHair: true, metal: true },
  facemask: { key: "mask", hidesHair: true, metal: true },
  beanie: { key: "cloche", softHat: true },
  cap: { key: "cap", softHat: true },
  // Bere: kasket kumaşı bere gibi durmuyordu; kodla çizilen yassı bere kullanılır.
  beret: null,
  tophat: { key: "fedora", softHat: true },
  hood: { key: "hood", hidesHair: true },
  // Taç, hale, vizör, bere: kodla ya da hazır modelle çizilen parçalar.
  crown: null,
  halo: null,
  visor: null,
};

const TOP: Record<string, GarmentPlan | null> = {
  shirt: { key: "tshirt" },
  jersey: { key: "polo" },
  jacket: { key: "suit", fullBody: true },
  hoodie: { key: "sweater" },
  armor: { key: "armor", under: "sweater", metal: true },
  robe: { key: "robe", fullBody: true },
  cape: { key: "tunic" },
};

const BOTTOM: Record<string, GarmentPlan | null> = {
  pants: { key: "wool" },
  shorts: { key: "shorts" },
  armor: { key: "vikingpants" },
};

const SHOES: Record<string, GarmentPlan | null> = {
  sneaker: { key: "shoe" },
  boot: { key: "boot" },
  dress: { key: "dress" },
  sandal: { key: "shoe" },
};

/** İşçi pantolonları (kargo) ayrıdır; diğer pantolonlar kumaş pantolondur. */
function bottomFor(def: AccessoryDef): GarmentPlan | null {
  if (def.look.style === "pants" && def.requires?.profession === "WORKER") return { key: "cargo" };
  return BOTTOM[def.look.style] ?? null;
}

/** Aksesuarın gerçek kıyafet karşılığı; yoksa (küpe, yüzük, taç...) null. */
export function garmentFor(def: AccessoryDef): GarmentPlan | null {
  switch (def.slot) {
    case "hat":
      return HAT[def.look.style] ?? null;
    case "top":
      return TOP[def.look.style] ?? null;
    case "bottom":
      return bottomFor(def);
    case "shoes":
      return SHOES[def.look.style] ?? null;
    default:
      return null;
  }
}

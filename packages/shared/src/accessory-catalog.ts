// Aksesuar kataloğu (Doruk, 2026-10-29). Mantık `accessories.ts` içinde; burada yalnızca veri var.
//
// - Herkesin giyebildiği 9 aksesuar (ilk sürümden).
// - Meslek aksesuarları: her meslek için 6 slot × 3 nadirlik = 18; kategorisi mesleğin alanıdır
//   (İşçi fiziksel, Beyaz Yaka finansal, Sanatçı zihinsel).
// - Kimlik grubu aksesuarları: 9 grubun her biri için her slottan bir tane (3 sıradan, 2 nadir, 1
//   efsanevi); kategorisi grubun kimlik kategorisidir (din, takım, ideoloji).
// Bonus yüzdesi nadirliğe bağlıdır (accessories.ts): sıradan +%1, nadir +%2, efsanevi +%3.

import type { AccessoryDef, AccessoryLook, AccessoryRarity, AccessorySlot } from "./accessories.js";
import type { IdentityCategory, Profession, TaskCategory } from "./game-config.js";

type Name = { tr: string; en: string };

function item(
  id: string,
  slot: AccessorySlot,
  rarity: AccessoryRarity,
  name: Name,
  category: TaskCategory,
  look: AccessoryLook,
  requires?: AccessoryDef["requires"],
): AccessoryDef {
  return { id, slot, rarity, name, category, look, ...(requires ? { requires } : {}) };
}

/** Herkesin giyebildiği aksesuarlar. */
const GENERAL: AccessoryDef[] = [
  item("beanie", "hat", "common", { tr: "Bere", en: "Beanie" }, "mental", {
    style: "beanie",
    color: "#3b6fb6",
  }),
  item("hoodie", "top", "common", { tr: "Kapüşonlu Sweatshirt", en: "Hoodie" }, "physical", {
    style: "hoodie",
    color: "#6b7280",
  }),
  item(
    "silver-earring",
    "earring",
    "common",
    { tr: "Gümüş Küpe", en: "Silver Earring" },
    "mental",
    {
      style: "stud",
      color: "#d5d9e0",
    },
  ),
  item("copper-ring", "ring", "common", { tr: "Bakır Kolye", en: "Copper Necklace" }, "financial", {
    style: "band",
    color: "#b87333",
  }),
  item("jeans", "bottom", "common", { tr: "Kot Pantolon", en: "Jeans" }, "financial", {
    style: "pants",
    color: "#2f4f8a",
  }),
  item("sneakers", "shoes", "common", { tr: "Spor Ayakkabı", en: "Sneakers" }, "physical", {
    style: "sneaker",
    color: "#e5484d",
    accent: "#ffffff",
  }),
];

/** Bir mesleğin 18 aksesuarı: her slot için sıradan, nadir, efsanevi (sırayla). */
type Trio = [[Name, AccessoryLook], [Name, AccessoryLook], [Name, AccessoryLook]];
type ProfessionSet = Record<AccessorySlot, Trio>;

const PROFESSION_CATEGORY: Record<Profession, TaskCategory> = {
  WORKER: "physical",
  WHITE_COLLAR: "financial",
  ARTIST: "mental",
};

const PROFESSION_ID: Record<Profession, string> = {
  WORKER: "worker",
  WHITE_COLLAR: "office",
  ARTIST: "artist",
};

const RARITY_ORDER: AccessoryRarity[] = ["common", "rare", "legendary"];
const SLOT_ID: Record<AccessorySlot, string> = {
  hat: "hat",
  top: "top",
  earring: "earring",
  ring: "ring",
  bottom: "bottom",
  shoes: "shoes",
};

/** İlk sürümde verilmiş kimlikler (envanterlerde kayıtlı) değişmesin diye korunur. */
const LEGACY_IDS: Record<string, string> = {
  "worker-hat-common": "worker-hardhat",
  "worker-hat-rare": "worker-welder-mask",
  "worker-hat-legendary": "worker-iron-man-mask",
};

function professionItems(profession: Profession, set: ProfessionSet): AccessoryDef[] {
  const out: AccessoryDef[] = [];
  for (const slot of Object.keys(set) as AccessorySlot[]) {
    set[slot].forEach(([name, look], i) => {
      const rarity = RARITY_ORDER[i] as AccessoryRarity;
      const id = `${PROFESSION_ID[profession]}-${SLOT_ID[slot]}-${rarity}`;
      out.push(
        item(LEGACY_IDS[id] ?? id, slot, rarity, name, PROFESSION_CATEGORY[profession], look, {
          profession,
        }),
      );
    });
  }
  return out;
}

const WORKER: ProfessionSet = {
  hat: [
    [
      { tr: "Baret", en: "Hard Hat" },
      { style: "helmet", color: "#f2c200" },
    ],
    [
      { tr: "Kaynakçı Maskesi", en: "Welder's Mask" },
      { style: "welder", color: "#4b5563", accent: "#101418" },
    ],
    [
      { tr: "Demir Adam Maskesi", en: "Iron Man Mask" },
      { style: "ironman", color: "#b3141b", accent: "#f2c200" },
    ],
  ],
  top: [
    [
      { tr: "İş Tulumu", en: "Work Overalls" },
      { style: "shirt", color: "#e8590c" },
    ],
    [
      { tr: "Reflektörlü Yelek", en: "Hi-Vis Vest" },
      { style: "shirt", color: "#c5f016", accent: "#e8590c" },
    ],
    [
      { tr: "Çelik Zırh", en: "Steel Plate Armor" },
      { style: "armor", color: "#9aa5b1" },
    ],
  ],
  earring: [
    [
      { tr: "Vida Küpe", en: "Screw Stud" },
      { style: "stud", color: "#8b8d98" },
    ],
    [
      { tr: "Cıvata Halka", en: "Bolt Hoop" },
      { style: "hoop", color: "#b5bcc4" },
    ],
    [
      { tr: "Altın Dişli Küpe", en: "Golden Gear Earring" },
      { style: "hoop", color: "#e5a100" },
    ],
  ],
  ring: [
    [
      { tr: "Somun Kolye", en: "Nut Necklace" },
      { style: "band", color: "#8b8d98" },
    ],
    [
      { tr: "Pirinç Yumruk Kolyesi", en: "Brass Knuckle Necklace" },
      { style: "band", color: "#c9a227" },
    ],
    [
      { tr: "Çekiç Ustası Madalyonu", en: "Hammer Master's Medallion" },
      { style: "band", color: "#e5a100" },
    ],
  ],
  bottom: [
    [
      { tr: "Kargo Pantolon", en: "Cargo Pants" },
      { style: "pants", color: "#6b6f45" },
    ],
    [
      { tr: "Deri Kaynak Pantolonu", en: "Leather Welding Chaps" },
      { style: "pants", color: "#7a4b2a" },
    ],
    [
      { tr: "Titanyum Bacak Zırhı", en: "Titanium Leg Armor" },
      { style: "armor", color: "#aab4c0" },
    ],
  ],
  shoes: [
    [
      { tr: "Çelik Burunlu Bot", en: "Steel-Toe Boots" },
      { style: "boot", color: "#6b4423", accent: "#9aa5b1" },
    ],
    [
      { tr: "Madenci Botu", en: "Miner's Boots" },
      { style: "boot", color: "#3a3f47", accent: "#f2c200" },
    ],
    [
      { tr: "Jet Çizme", en: "Jet Boots" },
      { style: "boot", color: "#b3141b", accent: "#f2c200" },
    ],
  ],
};

const OFFICE: ProfessionSet = {
  hat: [
    [
      { tr: "Fötr Şapka", en: "Fedora" },
      { style: "cap", color: "#4a4a52" },
    ],
    [
      { tr: "Silindir Şapka", en: "Top Hat" },
      { style: "tophat", color: "#1b1d22" },
    ],
    [
      { tr: "Patron Tacı", en: "Boss's Crown" },
      { style: "crown", color: "#e5a100" },
    ],
  ],
  top: [
    [
      { tr: "Gömlek", en: "Dress Shirt" },
      { style: "shirt", color: "#dbe7f5" },
    ],
    [
      { tr: "Kravatlı Ceket", en: "Blazer & Tie" },
      { style: "jacket", color: "#2b3a55", accent: "#b3141b" },
    ],
    [
      { tr: "Yönetim Kurulu Smokini", en: "Boardroom Tuxedo" },
      { style: "jacket", color: "#14161b", accent: "#ffffff" },
    ],
  ],
  earring: [
    [
      { tr: "İnci Küpe", en: "Pearl Stud" },
      { style: "stud", color: "#f3efe6" },
    ],
    [
      { tr: "Safir Küpe", en: "Sapphire Earring" },
      { style: "stud", color: "#2f5bd8" },
    ],
    [
      { tr: "Elmas Hisse Küpesi", en: "Diamond Stock Earring" },
      { style: "stud", color: "#bfeaff" },
    ],
  ],
  ring: [
    [
      { tr: "Gümüş Mühür Kolye", en: "Silver Signet Necklace" },
      { style: "band", color: "#d5d9e0" },
    ],
    [
      { tr: "Altın Mühür Kolye", en: "Gold Signet Necklace" },
      { style: "band", color: "#e5a100" },
    ],
    [
      { tr: "CEO Kolyesi", en: "CEO's Necklace" },
      { style: "band", color: "#bfeaff" },
    ],
  ],
  bottom: [
    [
      { tr: "Kumaş Pantolon", en: "Slacks" },
      { style: "pants", color: "#4a4f5a" },
    ],
    [
      { tr: "Takım Pantolon", en: "Suit Trousers" },
      { style: "pants", color: "#2b3a55" },
    ],
    [
      { tr: "İpek Çizgili Pantolon", en: "Silk Pinstripe Trousers" },
      { style: "pants", color: "#14161b" },
    ],
  ],
  shoes: [
    [
      { tr: "Klasik Ayakkabı", en: "Oxford Shoes" },
      { style: "dress", color: "#3b2a20" },
    ],
    [
      { tr: "Rugan Ayakkabı", en: "Patent Leather Shoes" },
      { style: "dress", color: "#101418" },
    ],
    [
      { tr: "Altın Tabanlı Mokasen", en: "Gold-Sole Loafers" },
      { style: "dress", color: "#3b2a20", accent: "#e5a100" },
    ],
  ],
};

const ARTIST: ProfessionSet = {
  hat: [
    [
      { tr: "Ressam Bereti", en: "Painter's Beret" },
      { style: "beret", color: "#8a2be2" },
    ],
    [
      { tr: "Şair Kasketi", en: "Poet's Flat Cap" },
      { style: "cap", color: "#5b6b4f" },
    ],
    [
      { tr: "İlham Halesi", en: "Halo of Inspiration" },
      { style: "halo", color: "#ffd84d" },
    ],
  ],
  top: [
    [
      { tr: "Boyalı Önlük", en: "Paint-Splattered Smock" },
      { style: "shirt", color: "#f1e9d8", accent: "#e5484d" },
    ],
    [
      { tr: "Sahne Ceketi", en: "Stage Jacket" },
      { style: "jacket", color: "#7a1fa2", accent: "#ffd84d" },
    ],
    [
      { tr: "Yıldız Pelerini", en: "Starlit Cape" },
      { style: "cape", color: "#1b2a6b", accent: "#ffd84d" },
    ],
  ],
  earring: [
    [
      { tr: "Nota Küpe", en: "Note Stud" },
      { style: "stud", color: "#1b1d22" },
    ],
    [
      { tr: "Kristal Küpe", en: "Crystal Drop" },
      { style: "hoop", color: "#bfeaff" },
    ],
    [
      { tr: "İlham Perisi Küpesi", en: "Muse's Earring" },
      { style: "hoop", color: "#ff7ad9" },
    ],
  ],
  ring: [
    [
      { tr: "Fırça Kolye", en: "Brush Necklace" },
      { style: "band", color: "#8b5a2b" },
    ],
    [
      { tr: "Sanat Madalyonu", en: "Artist's Medallion" },
      { style: "band", color: "#7a1fa2" },
    ],
    [
      { tr: "Usta Kolyesi", en: "Maestro's Necklace" },
      { style: "band", color: "#ffd84d" },
    ],
  ],
  bottom: [
    [
      { tr: "Bol Paça Pantolon", en: "Harem Pants" },
      { style: "pants", color: "#c97b3d" },
    ],
    [
      { tr: "Sahne Pantolonu", en: "Stage Trousers" },
      { style: "pants", color: "#7a1fa2" },
    ],
    [
      { tr: "Gökkuşağı Pantolon", en: "Rainbow Trousers" },
      { style: "pants", color: "#ff7ad9" },
    ],
  ],
  shoes: [
    [
      { tr: "Tuval Ayakkabı", en: "Canvas Shoes" },
      { style: "sneaker", color: "#f1e9d8", accent: "#1b1d22" },
    ],
    [
      { tr: "Dans Ayakkabısı", en: "Dance Shoes" },
      { style: "dress", color: "#c0392b" },
    ],
    [
      { tr: "Camdan Terlik", en: "Glass Slippers" },
      { style: "dress", color: "#bfeaff" },
    ],
  ],
};

interface IdentitySet {
  groupId: string;
  key: string;
  category: IdentityCategory;
  hat: [Name, AccessoryLook];
  top: [Name, AccessoryLook];
  earring: [Name, AccessoryLook];
  ring: [Name, AccessoryLook];
  bottom: [Name, AccessoryLook];
  shoes: [Name, AccessoryLook];
}

/** Her grupta nadirlik dağılımı: şapka nadir, üst efsanevi, küpe sıradan, yüzük nadir, alt ve ayakkabı sıradan. */
const IDENTITY_RARITY: Record<AccessorySlot, AccessoryRarity> = {
  hat: "rare",
  top: "legendary",
  earring: "common",
  ring: "rare",
  bottom: "common",
  shoes: "common",
};

function identityItems(set: IdentitySet): AccessoryDef[] {
  return (Object.keys(IDENTITY_RARITY) as AccessorySlot[]).map((slot) => {
    const [name, look] = set[slot];
    return item(
      `${set.key}-${SLOT_ID[slot]}`,
      slot,
      IDENTITY_RARITY[slot],
      name,
      set.category,
      look,
      { identityGroupId: set.groupId },
    );
  });
}

const IDENTITY: IdentitySet[] = [
  {
    groupId: "identity-mesopotamian-root",
    key: "mesopotamia",
    category: "religion",
    hat: [
      { tr: "Ziggurat Tacı", en: "Ziggurat Crown" },
      { style: "crown", color: "#c9a227" },
    ],
    top: [
      { tr: "Kil Tablet Cübbesi", en: "Clay-Tablet Robe" },
      { style: "robe", color: "#b5835a", accent: "#7a4b2a" },
    ],
    earring: [
      { tr: "Çivi Yazılı Küpe", en: "Cuneiform Stud" },
      { style: "stud", color: "#b5835a" },
    ],
    ring: [
      { tr: "Dicle Madalyonu", en: "Tigris Medallion" },
      { style: "band", color: "#2f7d8c" },
    ],
    bottom: [
      { tr: "Sümer Eteği", en: "Sumerian Kilt" },
      { style: "shorts", color: "#d9b77a" },
    ],
    shoes: [
      { tr: "Fırat Sandaleti", en: "Euphrates Sandals" },
      { style: "sandal", color: "#8a5a3b" },
    ],
  },
  {
    groupId: "identity-anunnaki-path",
    key: "anunnaki",
    category: "religion",
    hat: [
      { tr: "Gökgezen Miğferi", en: "Skywalker Helm" },
      { style: "helmet", color: "#7d8fa6" },
    ],
    top: [
      { tr: "Nibiru Zırhı", en: "Nibiru Armor" },
      { style: "armor", color: "#5a4bb5", accent: "#bfeaff" },
    ],
    earring: [
      { tr: "Yıldız Tozu Küpe", en: "Stardust Stud" },
      { style: "stud", color: "#bfeaff" },
    ],
    ring: [
      { tr: "Atalar Kolyesi", en: "Necklace of the Elders" },
      { style: "band", color: "#5a4bb5" },
    ],
    bottom: [
      { tr: "Gök Tanrı Dizliği", en: "Sky-God Greaves" },
      { style: "pants", color: "#4b5a8a" },
    ],
    shoes: [
      { tr: "Kozmik Çizme", en: "Cosmic Boots" },
      { style: "boot", color: "#3b2f7a", accent: "#bfeaff" },
    ],
  },
  {
    groupId: "identity-solar-mysticism",
    key: "solar",
    category: "religion",
    hat: [
      { tr: "Güneş Tacı", en: "Sun Crown" },
      { style: "crown", color: "#ffb300" },
    ],
    top: [
      { tr: "Gün Doğumu Cüppesi", en: "Sunrise Robe" },
      { style: "robe", color: "#ff8a3d", accent: "#ffd84d" },
    ],
    earring: [
      { tr: "Işın Küpe", en: "Ray Stud" },
      { style: "stud", color: "#ffd84d" },
    ],
    ring: [
      { tr: "Gün Dönümü Kolyesi", en: "Solstice Necklace" },
      { style: "band", color: "#ffb300" },
    ],
    bottom: [
      { tr: "Safran Şalvar", en: "Saffron Trousers" },
      { style: "pants", color: "#e08a00" },
    ],
    shoes: [
      { tr: "Altın Sandalet", en: "Golden Sandals" },
      { style: "sandal", color: "#e5a100" },
    ],
  },
  {
    groupId: "identity-galactic-athletic",
    key: "galactic",
    category: "team",
    hat: [
      { tr: "Galaktik Şapka", en: "Galaktik Club Cap" },
      { style: "cap", color: "#e5a100" },
    ],
    top: [
      { tr: "Galaktik Forma", en: "Galaktik Jersey" },
      { style: "jersey", color: "#d4202a", accent: "#e5a100" },
    ],
    earring: [
      { tr: "Yıldız Rozet Küpe", en: "Star Badge Stud" },
      { style: "stud", color: "#e5a100" },
    ],
    ring: [
      { tr: "Şampiyonluk Kolyesi", en: "Championship Necklace" },
      { style: "band", color: "#e5a100" },
    ],
    bottom: [
      { tr: "Maç Şortu", en: "Match Shorts" },
      { style: "shorts", color: "#d4202a" },
    ],
    shoes: [
      { tr: "Krampon", en: "Cleats" },
      { style: "sneaker", color: "#101418", accent: "#e5a100" },
    ],
  },
  {
    groupId: "identity-anatolia-demirspor",
    key: "demirspor",
    category: "team",
    hat: [
      { tr: "Demir Bere", en: "Iron Beanie" },
      { style: "beanie", color: "#2a5db0" },
    ],
    top: [
      { tr: "Demirspor Forması", en: "Demirspor Jersey" },
      { style: "jersey", color: "#2a5db0", accent: "#b7202a" },
    ],
    earring: [
      { tr: "Çelik Küpe", en: "Steel Stud" },
      { style: "stud", color: "#aab4c0" },
    ],
    ring: [
      { tr: "Demir Yumruk Kolyesi", en: "Iron Fist Necklace" },
      { style: "band", color: "#8b8d98" },
    ],
    bottom: [
      { tr: "Tribün Şortu", en: "Terrace Shorts" },
      { style: "shorts", color: "#b7202a" },
    ],
    shoes: [
      { tr: "Çelik Tabanlı Krampon", en: "Steel-Stud Cleats" },
      { style: "sneaker", color: "#2a5db0", accent: "#ffffff" },
    ],
  },
  {
    groupId: "identity-metropol-united",
    key: "metropol",
    category: "team",
    hat: [
      { tr: "Metropol Şapkası", en: "Metropol Cap" },
      { style: "cap", color: "#1b8a5a" },
    ],
    top: [
      { tr: "Metropol Forması", en: "Metropol Jersey" },
      { style: "jersey", color: "#1b8a5a", accent: "#ffffff" },
    ],
    earring: [
      { tr: "Gökdelen Küpe", en: "Skyscraper Stud" },
      { style: "stud", color: "#9fe0c2" },
    ],
    ring: [
      { tr: "Kupa Kolyesi", en: "Trophy Necklace" },
      { style: "band", color: "#e5a100" },
    ],
    bottom: [
      { tr: "Antrenman Şortu", en: "Training Shorts" },
      { style: "shorts", color: "#14161b" },
    ],
    shoes: [
      { tr: "Şehir Kramponu", en: "City Cleats" },
      { style: "sneaker", color: "#1b8a5a", accent: "#ffffff" },
    ],
  },
  {
    groupId: "identity-romantic-drama",
    key: "romance",
    category: "ideology",
    hat: [
      { tr: "Gül Taçlı Şapka", en: "Rose-Crowned Hat" },
      { style: "tophat", color: "#c2185b" },
    ],
    top: [
      { tr: "Kadife Dram Ceketi", en: "Velvet Drama Coat" },
      { style: "jacket", color: "#7b1233", accent: "#ffd1dc" },
    ],
    earring: [
      { tr: "Kırık Kalp Küpe", en: "Broken Heart Stud" },
      { style: "stud", color: "#e5484d" },
    ],
    ring: [
      { tr: "Söz Kolyesi", en: "Promise Necklace" },
      { style: "band", color: "#ffd1dc" },
    ],
    bottom: [
      { tr: "Vals Pantolonu", en: "Waltz Trousers" },
      { style: "pants", color: "#4a1030" },
    ],
    shoes: [
      { tr: "Balo Ayakkabısı", en: "Ballroom Shoes" },
      { style: "dress", color: "#7b1233" },
    ],
  },
  {
    groupId: "identity-scifi-dystopia",
    key: "scifi",
    category: "ideology",
    hat: [
      { tr: "Neon Vizör", en: "Neon Visor" },
      { style: "visor", color: "#00e5ff" },
    ],
    top: [
      { tr: "Siber Zırh Ceketi", en: "Cyber Armor Jacket" },
      { style: "armor", color: "#222a35", accent: "#00e5ff" },
    ],
    earring: [
      { tr: "Veri Çipi Küpe", en: "Data-Chip Stud" },
      { style: "stud", color: "#00e5ff" },
    ],
    ring: [
      { tr: "Hologram Kolye", en: "Hologram Necklace" },
      { style: "band", color: "#7cffcb" },
    ],
    bottom: [
      { tr: "Karbon Pantolon", en: "Carbon Pants" },
      { style: "pants", color: "#1b1d22" },
    ],
    shoes: [
      { tr: "Antigrav Botlar", en: "Antigrav Boots" },
      { style: "boot", color: "#222a35", accent: "#00e5ff" },
    ],
  },
  {
    groupId: "identity-horror-thriller",
    key: "horror",
    category: "ideology",
    hat: [
      { tr: "Hayalet Kukuleta", en: "Phantom Hood" },
      { style: "hood", color: "#4b4f5a" },
    ],
    top: [
      { tr: "Dehşet Pelerini", en: "Cloak of Dread" },
      { style: "cape", color: "#2a0f14", accent: "#8a0f1c" },
    ],
    earring: [
      { tr: "Kuru Kafa Küpe", en: "Skull Stud" },
      { style: "stud", color: "#e8e3d3" },
    ],
    ring: [
      { tr: "Lanetli Kolye", en: "Cursed Necklace" },
      { style: "band", color: "#8a0f1c" },
    ],
    bottom: [
      { tr: "Paçavra Pantolon", en: "Tattered Trousers" },
      { style: "pants", color: "#3a3226" },
    ],
    shoes: [
      { tr: "Gıcırtılı Botlar", en: "Creaking Boots" },
      { style: "boot", color: "#2a2118", accent: "#6b6f45" },
    ],
  },
];

export const ACCESSORY_CATALOG: readonly AccessoryDef[] = [
  ...GENERAL,
  ...professionItems("WORKER", WORKER),
  ...professionItems("WHITE_COLLAR", OFFICE),
  ...professionItems("ARTIST", ARTIST),
  ...IDENTITY.flatMap(identityItems),
];

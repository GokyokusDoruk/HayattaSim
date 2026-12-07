// Oyunun tüm sayısal kuralları tek yerde (docs/game-rules.md ile birebir).
// Puanlar ×10 ölçektedir; bonuslar %5'in katı olduğu için küsürat oluşmaz.

export const GAME_TIME_ZONE = "Europe/Istanbul";

/**
 * Oyun hızı çarpanı (Doruk, 2026-11-02; 4 -> 8 -> 4 -> 16: 2026-11-03; 24: 2026-11-30, küçük görev
 * 5 dk, orta 10 dk, büyük 20 dk): task ve nadir/efsanevi task SÜRELERİ bu sayıya bölünür
 * (8 saatlik task 2 saat sürer). Tablolardaki "saat" değerleri (2/4/8, 1/2/4/8/12) görev kimliği olarak
 * kalır, gerçek süre değildir. 1 yapılırsa eski hız döner. Ödül, kayıp ve maliyetler bundan etkilenmez.
 */
export const GAME_SPEED = 24;

/**
 * Task ödül/kayıpları ve yetenek maliyetlerinin bölücüsü. Doruk 2026-11-03'te bunları eski değerlerine
 * döndürdü (yalnız süre 4x hızlı), bu yüzden 1'dir. Ödül ve maliyetleri ölçeklemek istenirse tek yer burası;
 * küsürat bonuslar uygulandıktan sonra tek yerde yuvarlanır (kazanç en yakın tam sayı, kayıp ve maliyet yukarı).
 */
export const VALUE_DIVISOR = 1;

/** Yetenek maliyeti gibi tam sayı kalması gereken değerler için: bölünür, yukarı yuvarlanır. */
export const scaleCost = (cost: number): number => Math.ceil(cost / VALUE_DIVISOR);

export const ATTRIBUTE_CATEGORIES = ["physical", "mental", "financial"] as const;
export const IDENTITY_CATEGORIES = ["religion", "team", "ideology"] as const;
export const TASK_CATEGORIES = [...ATTRIBUTE_CATEGORIES, ...IDENTITY_CATEGORIES] as const;

export type AttributeCategory = (typeof ATTRIBUTE_CATEGORIES)[number];
export type IdentityCategory = (typeof IDENTITY_CATEGORIES)[number];
export type TaskCategory = (typeof TASK_CATEGORIES)[number];

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const TASK_DIFFICULTY: Record<
  Difficulty,
  { hours: number; baseSuccess: number; reward: number; loss: number }
> = {
  easy: { hours: 2, baseSuccess: 0.75, reward: 60, loss: 30 },
  medium: { hours: 4, baseSuccess: 0.4, reward: 120, loss: 60 },
  hard: { hours: 8, baseSuccess: 0.15, reward: 180, loss: 90 },
};

/**
 * Grup taskı başarı şansı (temel): sıradan kolay %75'e çıktığında (T68) grup taskları eskisi gibi
 * kaldı (kolay %65, orta %40, zor %15). Süreler sıradan taskla aynıdır.
 */
export const GROUP_BASE_SUCCESS: Record<Difficulty, number> = {
  easy: 0.65,
  medium: 0.4,
  hard: 0.15,
};

/** Grup taskı kazancı sıradan taskın iki katıdır; kayıp kazancın yarısı kalır (Doruk, T68). */
export const GROUP_REWARD_MULTIPLIER = 2;

export const MAX_SUCCESS_CHANCE = 1;

/** Bir sezon (oyun) 7 gün sürer: pazartesi 00:00'dan pazartesi 00:00'a (Doruk, T82). */
export const SEASON_DAYS = 7;

/** Her tam gün +12 yaş: 1. gün 0, 7. gün 72 yaş (Doruk, T82; önceden gün başı +3, sezon 31 gün). */
export const AGE_YEARS_PER_DAY = 12;

export const LIFE_STAGES = ["childhood", "youth", "adulthood", "middleAge", "oldAge"] as const;
export type LifeStage = (typeof LIFE_STAGES)[number];

/** Kişisel gün aralıkları (1'den başlar, `lastDay` dahil). */
export const LIFE_STAGE_DAYS: Record<LifeStage, { firstDay: number; lastDay: number | null }> = {
  childhood: { firstDay: 1, lastDay: 1 },
  youth: { firstDay: 2, lastDay: 2 },
  adulthood: { firstDay: 3, lastDay: 4 },
  middleAge: { firstDay: 5, lastDay: 6 },
  oldAge: { firstDay: 7, lastDay: null },
};

/** Yetenek açma ve geliştirme maliyetleri (T69-T70; T80'in 4 katı T83'te geri alındı: S1 250, ++ 400). */
export const SKILL_LEVEL_COST: readonly number[] = [250, 1000, 2000, 3500].map(scaleCost);
export const SKILL_UPGRADE_COST: readonly number[] = [400, 1250, 3000, 4500].map(scaleCost);

export const STARTING_ATTRIBUTE_POINTS = 1500;
export const STARTING_IDENTITY_POINTS = 0;

export const BASE_TASK_SLOTS = 3;
export const MAX_TASK_SLOTS = 5;
export const EXTRA_TASK_SLOT_COIN_COST = 5000;

export const BASE_FRIEND_LIMIT = 4;
export const EXTRA_FRIEND_SLOT_COIN_COSTS = [1000, 1000] as const;

/** Süren işi hemen bitirmenin sabit fiyatı (Doruk, 2026-12-07; önceden kalan oyun saati başına 10). */
export const SPEED_UP_COIN_COST = 5;
/** İşin bitmesine bu kadar (gerçek süre) ya da daha az kaldıysa hemen bitirilemez: son 2 dakika. */
export const SPEED_UP_LOCK_MS = 2 * 60_000;

export const TRADE_TAX_RATE = 0.25;
/** "Takas vergisini sıfırla" hakkının coin fiyatı (Doruk, T41); hesaba kalıcı eklenir. */
export const TRADE_TAX_FREE_COIN_COST = 5000;
export const TRADES_PER_DAY = 1;
/** Takasta verilen ve istenen en az puan (Doruk, T24): 4 verene vergiden sonra 3 ulaşır. */
export const TRADE_MIN_AMOUNT = 4;

export const GROUP_TASK_MAX_MEMBERS = 4;

export const AFFILIATION_HAPPINESS_MULTIPLIER = { first: 1.2, middle: 1, last: 0.8 } as const;
export const PROFESSION_HAPPINESS_MULTIPLIER = 1.2;

// --- Bonuslar (game-rules §5–§7). Yüzdeler tam sayıdır: 10 = %10. ---

/** Prisma `Profession` enum'u ile aynı değerler. */
export const PROFESSIONS = ["WHITE_COLLAR", "WORKER", "ARTIST"] as const;
export type Profession = (typeof PROFESSIONS)[number];

/** Bir bonus kaynağının (dönem, meslek) task üzerindeki etkisi. */
export interface TaskBonus {
  /** Başarılı task ödülü artışı. */
  gainPct?: number;
  /** Süre kısalması. */
  speedPct?: number;
  /** Başarısızlık kaybı azalması (diğer azaltmalarla çarpılır). */
  lossReductionPct?: number;
  /** Yalnız ana kategorisi eşleşen tasklarda kazanç artışı (T58). */
  categoryGainPct?: Partial<Record<TaskCategory, number>>;
  /** Yalnız ana kategorisi eşleşen tasklarda süre kısalması (T58). */
  categorySpeedPct?: Partial<Record<TaskCategory, number>>;
}

/** Dönem bonusları yalnız kendi döneminde geçerlidir; ad çeviride `lifeStrip.bonus.<dönem>.name` (T58). */
export const LIFE_STAGE_BONUS: Record<LifeStage, TaskBonus> = {
  childhood: { categoryGainPct: { mental: 10 }, categorySpeedPct: { mental: 10 } },
  youth: { categoryGainPct: { physical: 10 }, categorySpeedPct: { physical: 10 } },
  adulthood: {
    categoryGainPct: { financial: 10, ideology: 10 },
    categorySpeedPct: { financial: 10 },
  },
  middleAge: { lossReductionPct: 25, categoryGainPct: { team: 10 } },
  oldAge: { gainPct: 25, categoryGainPct: { religion: 10 } },
};

/** Meslek bonusları yalnızca normal tasklarda ve seçimli eventlerde geçerlidir, grup tasklarında değil. */
export const PROFESSION_BONUS: Record<Profession, TaskBonus> = {
  WHITE_COLLAR: { gainPct: 50 },
  ARTIST: { speedPct: 10 },
  WORKER: { lossReductionPct: 50 },
};

/** Mesleğin alanı: sezon sonunda bu özellik puanı ×1,2 mutluluk verir. */
export const PROFESSION_ATTRIBUTE: Record<Profession, AttributeCategory> = {
  WHITE_COLLAR: "financial",
  ARTIST: "mental",
  WORKER: "physical",
};

/** Çocuklukta kapalı task kategorileri (kimlik tasklarının hepsi). */
export const CHILDHOOD_LOCKED_CATEGORIES: readonly TaskCategory[] = IDENTITY_CATEGORIES;

// --- Beceri ağaçları (game-rules §6) ---

export const SKILL_BRANCHES = [
  "strength",
  "health",
  "charisma",
  "educator",
  "intelligence",
  "academic",
  "economy",
  "investment",
  "trade",
  "faith",
  "fanaticism",
  "idea",
] as const;
export type SkillBranch = (typeof SKILL_BRANCHES)[number];

export type SkillLevel = 1 | 2 | 3 | 4;

/** S2 ve sonrasının ek etkisi; `scope: "category"` yalnızca dalın kendi kategorisinde, `"all"` tüm tasklarda. */
export interface SkillExtraEffect {
  kind: "gain" | "speed" | "lossReduction";
  scope: "category" | "all";
}

export interface SkillBranchDefinition {
  category: TaskCategory;
  /** Sırayla S1, S2, ...; S1'in ek etkisi yoktur. Dizi uzunluğu dalın en yüksek seviyesidir. */
  extras: readonly (SkillExtraEffect | null)[];
}

const gain = (scope: SkillExtraEffect["scope"]): SkillExtraEffect => ({ kind: "gain", scope });
const speed = (scope: SkillExtraEffect["scope"]): SkillExtraEffect => ({ kind: "speed", scope });
const lossReduction = (scope: SkillExtraEffect["scope"]): SkillExtraEffect => ({
  kind: "lossReduction",
  scope,
});

export const SKILL_TREE: Record<SkillBranch, SkillBranchDefinition> = {
  strength: { category: "physical", extras: [null, gain("category"), gain("all")] },
  health: { category: "physical", extras: [null, speed("category"), speed("all")] },
  charisma: {
    category: "physical",
    extras: [null, lossReduction("category"), lossReduction("all")],
  },
  educator: { category: "mental", extras: [null, gain("category"), gain("all")] },
  intelligence: { category: "mental", extras: [null, speed("category"), speed("all")] },
  academic: { category: "mental", extras: [null, lossReduction("category"), lossReduction("all")] },
  economy: { category: "financial", extras: [null, gain("category"), gain("all")] },
  investment: { category: "financial", extras: [null, speed("category"), speed("all")] },
  trade: { category: "financial", extras: [null, lossReduction("category"), lossReduction("all")] },
  faith: {
    category: "religion",
    extras: [null, speed("category"), lossReduction("category"), gain("all")],
  },
  fanaticism: {
    category: "team",
    extras: [null, lossReduction("category"), gain("category"), speed("all")],
  },
  idea: {
    category: "ideology",
    extras: [null, gain("category"), speed("category"), lossReduction("all")],
  },
};

/**
 * Beceri etkilerinin yüzdeleri: normal / geliştirilmiş (game-rules §6).
 * Kategoriye özel kazanç ve kayıp %25 → %40; kategori süresi ve "tüm tasklar" etkileri %10 → %15.
 * (T68'de %25 artırılmıştı; Doruk 2026-11-01'de eski değerlere döndürdü.)
 */
export const SKILL_EFFECT_PCT = {
  success: { normal: 5, upgraded: 10 },
  categoryGainOrLoss: { normal: 25, upgraded: 40 },
  speedOrAll: { normal: 10, upgraded: 15 },
} as const;

/** Mesaj uzunluğu (karakter) ve gönderme hızı sınırı (dakikada mesaj). */
export const MESSAGE_MAX_LENGTH = 500;
export const MESSAGES_PER_MINUTE = 20;
/** Sohbet son 10 mesajla açılır; yukarı kaydırınca 10'ar eski mesaj yüklenir (Doruk, T22). */
export const MESSAGE_PAGE_SIZE = 10;
/**
 * Grup sohbeti (T23): ad 3–30 karakter; kurarken en az 2 arkadaş. Üst sınır yöneticinin arkadaş
 * yeri kadardır (4, coinle 6).
 */
export const GROUP_NAME_MIN_LENGTH = 3;
export const GROUP_NAME_MAX_LENGTH = 30;
export const GROUP_CHAT_MIN_INVITES = 2;
/** Bu kadar farklı oyuncunun şikâyet ettiği mesaj herkesten gizlenir (OD-33). */
export const REPORTS_TO_HIDE = 3;

/** Misafir hesap bu kadar saat kullanılmazsa karakteriyle birlikte silinir (çıkış yapınca anında silinir). */
export const GUEST_IDLE_HOURS = 24;

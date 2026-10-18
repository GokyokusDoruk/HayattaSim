// Oyunun tüm sayısal kuralları tek yerde (docs/game-rules.md ile birebir).
// Puanlar ×10 ölçektedir; bonuslar %5'in katı olduğu için küsürat oluşmaz.

export const GAME_TIME_ZONE = "Europe/Istanbul";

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
  easy: { hours: 4, baseSuccess: 0.75, reward: 40, loss: 20 },
  medium: { hours: 8, baseSuccess: 0.5, reward: 80, loss: 40 },
  hard: { hours: 12, baseSuccess: 0.25, reward: 120, loss: 60 },
};

export const MAX_SUCCESS_CHANCE = 1;

export const AGE_YEARS_PER_DAY = 3;

export const LIFE_STAGES = ["childhood", "adulthood", "oldAge"] as const;
export type LifeStage = (typeof LIFE_STAGES)[number];

/** Kişisel gün aralıkları (1'den başlar, `lastDay` dahil). */
export const LIFE_STAGE_DAYS: Record<LifeStage, { firstDay: number; lastDay: number | null }> = {
  childhood: { firstDay: 1, lastDay: 10 },
  adulthood: { firstDay: 11, lastDay: 20 },
  oldAge: { firstDay: 21, lastDay: null },
};

export const SKILL_LEVEL_COST = [400, 4000, 8000, 10000] as const;
export const SKILL_UPGRADE_COST = [2000, 6000, 10000, 12000] as const;

export const STARTING_ATTRIBUTE_POINTS = 2000;
export const STARTING_IDENTITY_POINTS = 0;

export const BASE_TASK_SLOTS = 3;
export const MAX_TASK_SLOTS = 5;
export const EXTRA_TASK_SLOT_COIN_COST = 1000;

export const BASE_FRIEND_LIMIT = 4;
export const EXTRA_FRIEND_SLOT_COIN_COSTS = [500, 1000] as const;

export const SPEED_UP_COIN_COST_PER_HOUR = 20;

export const TRADE_TAX_RATE = 0.25;
export const TRADES_PER_DAY = 1;

export const GROUP_TASK_MAX_MEMBERS = 4;

export const AFFILIATION_HAPPINESS_MULTIPLIER = { first: 1.2, middle: 1, last: 0.8 } as const;
export const PROFESSION_HAPPINESS_MULTIPLIER = 1.2;

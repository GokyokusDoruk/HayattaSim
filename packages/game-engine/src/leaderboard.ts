// Profil puanı (mutluluk formülü, game-rules §12, OD-4) ve canlı sıralama (görev 7.2).

import {
  AFFILIATION_HAPPINESS_MULTIPLIER,
  ATTRIBUTE_CATEGORIES,
  type AttributeCategory,
  type IdentityCategory,
  PROFESSION_ATTRIBUTE,
  PROFESSION_HAPPINESS_MULTIPLIER,
  type Profession,
} from "@hayattasim/shared";

import { roundHalfUp } from "./task.js";

/** Çarpanlar onda bir cinsinden tam sayı tutulur (1,2 → 12), kayan nokta hatası olmasın. */
const tenths = (multiplier: number) => Math.round(multiplier * 10);

export interface GroupTotal {
  groupId: string;
  category: IdentityCategory;
  /** Bu sezon bütün oyuncuların gruba yatırdığı toplam. */
  total: number;
}

export type GroupStanding = "first" | "middle" | "last";

/**
 * Grupların sezon sırası (OD-23): her alanda en çok yatırım alan grup baskın (×1,2), en az alan
 * sonuncu (×0,8), arada kalanlar ×1. Eşit toplamlar aynı sırayı alır; bir alandaki bütün gruplar
 * eşitse hepsi ×1.
 */
export function groupStandings(groups: readonly GroupTotal[]): Map<string, GroupStanding> {
  const standings = new Map<string, GroupStanding>();
  const categories = new Set(groups.map((g) => g.category));
  for (const category of categories) {
    const inCategory = groups.filter((g) => g.category === category);
    const max = Math.max(...inCategory.map((g) => g.total));
    const min = Math.min(...inCategory.map((g) => g.total));
    for (const g of inCategory) {
      const standing =
        max === min ? "middle" : g.total === max ? "first" : g.total === min ? "last" : "middle";
      standings.set(g.groupId, standing);
    }
  }
  return standings;
}

export interface ProfileInput {
  /** Mutluluk Sayısı bakiyesi ("cash mutluluk puanı"). */
  happiness: number;
  /** Elde kalan özellik puanları. */
  attributes: Record<AttributeCategory, number>;
  profession: Profession | null;
  /** Gruplara yatırılan kimlik puanları. */
  investments: readonly { groupId: string; amount: number }[];
  /**
   * Gruba yatırılmamış (cepteki) Din + Takım + İdeoloji puanı. Yalnızca sezon sonu sıralamasında
   * ×1 sayılır (Doruk, T32); canlı sıralamada ve haftalık kayıtta verilmez.
   */
  pocketIdentity?: number;
}

export interface ProfileScore {
  /** Mutluluk Sayısı. */
  happiness: number;
  /** Özellik Puanı: Fiziksel + Zihinsel + Finansal, mesleğin alanı ×1,2. */
  attributes: number;
  /** Kimlik Puanı: yatırılan her puan × grubun sezon sırası çarpanı (+ sezon sonunda cepteki ×1). */
  identity: number;
  total: number;
}

/**
 * Profil puanı = Mutluluk Sayısı + Özellik Puanı + Kimlik Puanı (game-rules §12). Özellik ve kimlik
 * puanı ayrı ayrı yarım yukarı yuvarlanır; toplam bu üçünün toplamıdır. Harcanmamış kimlik puanı
 * sezon içinde sayılmaz, sezon sonunda ×1 sayılır (`pocketIdentity`).
 */
export function profileScore(
  input: ProfileInput,
  standings: ReadonlyMap<string, GroupStanding>,
): ProfileScore {
  const field = input.profession ? PROFESSION_ATTRIBUTE[input.profession] : null;
  let attributeTenths = 0;
  for (const kind of ATTRIBUTE_CATEGORIES) {
    const k = kind === field ? tenths(PROFESSION_HAPPINESS_MULTIPLIER) : 10;
    attributeTenths += input.attributes[kind] * k;
  }
  let identityTenths = 0;
  for (const inv of input.investments) {
    const standing = standings.get(inv.groupId) ?? "middle";
    identityTenths += inv.amount * tenths(AFFILIATION_HAPPINESS_MULTIPLIER[standing]);
  }
  identityTenths += (input.pocketIdentity ?? 0) * 10;
  const attributes = roundHalfUp(attributeTenths, 10);
  const identity = roundHalfUp(identityTenths, 10);
  return {
    happiness: input.happiness,
    attributes,
    identity,
    total: input.happiness + attributes + identity,
  };
}

/**
 * Sıra numaraları: puana göre büyükten küçüğe; eşit puanlılar aynı sırayı alır ve sonraki sıra
 * atlanır (1, 2, 2, 4). Eşitlerin listedeki sırası `tieBreak` ile belirlenir.
 */
export function rankScores<T extends { score: number }>(
  entries: readonly T[],
  tieBreak: (a: T, b: T) => number,
): (T & { rank: number })[] {
  const sorted = [...entries].sort((a, b) => b.score - a.score || tieBreak(a, b));
  let rank = 0;
  return sorted.map((entry, i) => {
    if (i === 0 || entry.score !== sorted[i - 1]!.score) rank = i + 1;
    return { ...entry, rank };
  });
}

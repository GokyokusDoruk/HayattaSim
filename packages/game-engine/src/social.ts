// Sosyal kurallar (game-rules §10): uyum yüzdesi ve grup tasklarındaki uyum bonusu.

import { IDENTITY_CATEGORIES, type IdentityCategory } from "@hayattasim/shared";
import { roundHalfUp } from "./task.js";

/** Oyuncunun din, takım ve ideolojide mensup olduğu grup; mensubiyeti yoksa null ya da yok. */
export type Affiliations = Partial<Record<IdentityCategory, string | null>>;

/**
 * İki oyuncunun uyum yüzdesi: üç alandan kaçında aynı gruba mensup oldukları (Doruk, OD-15).
 * 1 ortak %33, 2 ortak %67, 3 ortak %100. Mensubiyeti olmayan alan ortak sayılmaz.
 */
export function harmonyPct(a: Affiliations, b: Affiliations): number {
  const shared = IDENTITY_CATEGORIES.filter((c) => a[c] && a[c] === b[c]).length;
  return roundHalfUp(shared * 100, IDENTITY_CATEGORIES.length);
}

/** 3–4 kişilik grupta uyum: tüm ikililerin uyum yüzdelerinin ortalaması (OD-15). */
export function groupHarmonyPct(members: readonly Affiliations[]): number {
  const pairs: number[] = [];
  // İkili yüzdeleri önce yuvarlanır (oyuncunun gördüğü %33 ve %67), sonra ortalaması alınır.
  for (let i = 0; i < members.length; i++) {
    for (let j = i + 1; j < members.length; j++) {
      pairs.push(harmonyPct(members[i] as Affiliations, members[j] as Affiliations));
    }
  }
  if (pairs.length === 0) return 0;
  return roundHalfUp(
    pairs.reduce((sum, p) => sum + p, 0),
    pairs.length,
  );
}

/** Grup taskında uyumun başarı şansına eklediği yüzde: ≥%25 → +3, ≥%50 → +5, ≥%75 → +8. */
export function harmonySuccessBonusPct(harmony: number): number {
  if (harmony >= 75) return 8;
  if (harmony >= 50) return 5;
  if (harmony >= 25) return 3;
  return 0;
}

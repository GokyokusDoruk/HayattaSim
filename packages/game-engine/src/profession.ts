// Meslek seçimi (game-rules §5, §7): yetişkinliğe geçerken (3. gün) seçilir, sezon sonuna kadar
// değişmez. Seçim zorunludur: 3. gün ya da sonra meslek seçmemiş oyuncu yeni task başlatamaz.

import type { Profession } from "@hayattasim/shared";
import { lifeStatus } from "./life.js";

export type ProfessionRuleCode = "PROFESSION_TOO_EARLY" | "PROFESSION_ALREADY_CHOSEN";

/** Meslek seçilebilir mi: çocuklukta ve gençlikte (1–2. gün) henüz değil, seçildiyse bir daha değil. */
export function professionChoiceBlocker(
  birthDate: string,
  profession: Profession | null,
  now: Date,
): ProfessionRuleCode | null {
  if (profession) return "PROFESSION_ALREADY_CHOSEN";
  const { stage } = lifeStatus(birthDate, now);
  if (stage === "childhood" || stage === "youth") return "PROFESSION_TOO_EARLY";
  return null;
}

/** 3. gün ve sonrasında meslek seçmemiş oyuncu önce meslek seçmeli. Ör. 3. gün, meslek yok → true. */
export function professionRequired(
  birthDate: string,
  profession: Profession | null,
  now: Date,
): boolean {
  return professionChoiceBlocker(birthDate, profession, now) === null;
}

export type TaskStartBlocker = "PROFESSION_REQUIRED";

/** Yeni task başlatmayı engelleyen kural; yoksa null. (Sezon bitimi kontrolü 4.2'de eklenecek.) */
export function taskStartBlocker(
  birthDate: string,
  profession: Profession | null,
  now: Date,
): TaskStartBlocker | null {
  return professionRequired(birthDate, profession, now) ? "PROFESSION_REQUIRED" : null;
}

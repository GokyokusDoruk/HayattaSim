// Metinlerdeki `{religion}`, `{team}`, `{ideology}` yer tutucularının doldurulması (task-catalog-draft).

import type { IdentityCategory } from "@hayattasim/shared";
import type { Localized } from "./schema.js";

/** Mensubiyeti olmayan oyuncu için genel ad (ör. "Dinin ritüelini yapmak"). */
export const GENERIC_GROUP_NAMES: Record<IdentityCategory, Localized> = {
  religion: { tr: "Dinin", en: "Faith" },
  team: { tr: "Takımın", en: "Team" },
  ideology: { tr: "İdeolojin", en: "Ideology" },
};

/**
 * Yer tutucuları oyuncunun mensup olduğu grubun adıyla doldurur; mensubiyet yoksa genel ad yazılır.
 * Ör. "{religion} için dağlara çıkmak" + Mezopotamya Kökü → "Mezopotamya Kökü için dağlara çıkmak".
 */
export function fillTitle(
  title: Localized,
  groups: Partial<Record<IdentityCategory, Localized>>,
): Localized {
  const fill = (text: string, lang: keyof Localized) =>
    text.replace(
      /\{(religion|team|ideology)\}/g,
      (_, key: IdentityCategory) => (groups[key] ?? GENERIC_GROUP_NAMES[key])[lang],
    );
  return { tr: fill(title.tr, "tr"), en: fill(title.en, "en") };
}

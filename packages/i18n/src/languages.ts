export const SUPPORTED_LANGUAGES = ["tr", "en"] as const;

export type Language = (typeof SUPPORTED_LANGUAGES)[number];

export const DEFAULT_LANGUAGE: Language = "tr";

/** Dil seçicide gösterilen adlar; her dil kendi adıyla yazılır. */
export const LANGUAGE_NAMES: Record<Language, string> = {
  tr: "Türkçe",
  en: "English",
};

export function isLanguage(value: unknown): value is Language {
  return typeof value === "string" && (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}

/** "en-US", "TR", "tr_TR" gibi etiketleri desteklenen bir dile çevirir; desteklenmiyorsa null. */
export function toLanguage(tag: string | null | undefined): Language | null {
  if (!tag) return null;
  const base = tag.trim().split(/[-_]/)[0]?.toLowerCase();
  return isLanguage(base) ? base : null;
}

/**
 * Adaylardan desteklenen ilk dili seçer; hiçbiri uymazsa Türkçe.
 * Öncelik sırası çağıran tarafından verilir: hesaptaki tercih, cihazda kayıtlı tercih, cihaz dilleri.
 */
export function resolveLanguage(candidates: ReadonlyArray<string | null | undefined>): Language {
  for (const candidate of candidates) {
    const language = toLanguage(candidate);
    if (language) return language;
  }
  return DEFAULT_LANGUAGE;
}

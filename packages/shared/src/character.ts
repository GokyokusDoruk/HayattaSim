// Karakter adı ve avatar kuralları (docs/game-rules.md §2, OD-3, OD-33); sunucu ve istemci aynı kuralları kullanır.

export const CHARACTER_NAME_MIN_LENGTH = 3;
export const CHARACTER_NAME_MAX_LENGTH = 20;

/** Harfle ya da rakamla başlar ve biter; arada harf, rakam ve tek boşluk olabilir. Ör. "Işık 34". */
const CHARACTER_NAME_PATTERN = /^[\p{L}\p{N}]+(?: [\p{L}\p{N}]+)*$/u;

/** Hazır avatarlar. Kimlikler veritabanına yazılır; görseller istemcidedir. */
export const AVATAR_IDS = [
  "fox",
  "panda",
  "lion",
  "frog",
  "octopus",
  "owl",
  "turtle",
  "bee",
] as const;
export type AvatarId = (typeof AVATAR_IDS)[number];

export function isAvatarId(value: string): value is AvatarId {
  return (AVATAR_IDS as readonly string[]).includes(value);
}

/** Ad hatası: istemcide `character.errors.<kod>` metnine çevrilir. */
export type CharacterNameError = "required" | "tooShort" | "tooLong" | "invalidCharacters";

/**
 * Adın saklanan ve gösterilen hâli: NFKC (ör. tam genişlikli "Ａｄａ" → "Ada"),
 * baştaki/sondaki boşluklar kırpılır, art arda boşluklar teke iner. Büyük/küçük harf korunur.
 */
export function normalizeCharacterName(name: string): string {
  return name.normalize("NFKC").trim().replace(/\s+/gu, " ");
}

/**
 * Benzersizlik anahtarı: normalize edilmiş ad + Türkçe küçük harf.
 * "Işık", "IŞIK" ve "ışık" aynı anahtarı ("ışık") verir; "İpek" ile "ipek" de ("ipek").
 */
export function characterNameKey(name: string): string {
  return normalizeCharacterName(name).toLocaleLowerCase("tr-TR").normalize("NFKC");
}

/** Normalize edilmiş adı denetler; uygunsa `undefined`. Uzunluk harf sayısıyla ölçülür (emoji vb. zaten yasak). */
export function validateCharacterName(name: string): CharacterNameError | undefined {
  const normalized = normalizeCharacterName(name);
  if (!normalized) return "required";
  const length = [...normalized].length;
  if (length < CHARACTER_NAME_MIN_LENGTH) return "tooShort";
  if (length > CHARACTER_NAME_MAX_LENGTH) return "tooLong";
  return CHARACTER_NAME_PATTERN.test(normalized) ? undefined : "invalidCharacters";
}

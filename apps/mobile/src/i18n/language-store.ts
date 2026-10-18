import { resolveLanguage, toLanguage, type Language } from "@hayattasim/i18n";

/** AsyncStorage'ın kullandığımız kısmı; testlerde sahte depo verilebilsin diye ayrı. */
export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export const LANGUAGE_STORAGE_KEY = "hayattasim.language";

/** Açılışta dili seçer: önce cihazda kayıtlı tercih, sonra cihaz dilleri, en son Türkçe. */
export async function loadLanguage(
  storage: KeyValueStorage,
  deviceLanguages: ReadonlyArray<string | null>,
): Promise<Language> {
  let stored: string | null = null;
  try {
    stored = await storage.getItem(LANGUAGE_STORAGE_KEY);
  } catch {
    // Depo okunamazsa (ör. tarayıcıda gizli mod kısıtı) cihaz diline düşülür.
  }
  return resolveLanguage([toLanguage(stored), ...deviceLanguages]);
}

export async function saveLanguage(storage: KeyValueStorage, language: Language): Promise<void> {
  try {
    await storage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // Kaydedilemese de dil bu oturumda değişmiş olur.
  }
}

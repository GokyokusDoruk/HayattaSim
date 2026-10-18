import AsyncStorage from "@react-native-async-storage/async-storage";
import { DEFAULT_LANGUAGE, messages, type Language } from "@hayattasim/i18n";
import { getLocales } from "expo-localization";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import { loadLanguage, saveLanguage } from "./language-store";

// Web'de AsyncStorage localStorage'ı kullanır, iOS'ta cihaz deposunu.
// Girişten sonra hesaptaki tercih önceliklidir (bkz. auth/auth-context.tsx).

function applyDocumentLanguage(language: string) {
  if (typeof document !== "undefined") document.documentElement.lang = language;
}

let ready: Promise<void> | undefined;

/** i18next'i bir kez başlatır; kayıtlı dil okunana kadar ekranlar çizilmez (dil "zıplaması" olmasın). */
export function initI18n(): Promise<void> {
  ready ??= (async () => {
    const language = await loadLanguage(
      AsyncStorage,
      getLocales().map((locale) => locale.languageCode),
    );
    i18n.on("languageChanged", applyDocumentLanguage);
    await i18n.use(initReactI18next).init({
      resources: {
        tr: { translation: messages.tr },
        en: { translation: messages.en },
      },
      lng: language,
      fallbackLng: DEFAULT_LANGUAGE,
      interpolation: { escapeValue: false }, // React zaten kaçışlıyor
    });
    applyDocumentLanguage(language);
  })();
  return ready;
}

/** Dili anında değiştirir ve cihazda saklar. */
export async function setLanguage(language: Language): Promise<void> {
  await i18n.changeLanguage(language);
  await saveLanguage(AsyncStorage, language);
}

export { i18n };

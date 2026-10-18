import type { tr } from "@hayattasim/i18n";

// t("home.subtitle") gibi anahtarlar derleme anında denetlensin; yanlış anahtar tip hatası verir.
declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "translation";
    resources: { translation: typeof tr };
  }
}

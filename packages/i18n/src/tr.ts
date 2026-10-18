// Arayüz metinlerinin kaynağı Türkçedir; diğer diller bu yapıya birebir uymak zorundadır (bkz. en.ts).
export const tr = {
  common: {
    appName: "HayattaSim",
  },
  language: {
    label: "Dil",
  },
  auth: {
    login: {
      title: "Giriş yap",
      submit: "Giriş yap",
      noAccount: "Hesabın yok mu?",
      toRegister: "Kayıt ol",
    },
    register: {
      title: "Kayıt ol",
      submit: "Hesabı oluştur",
      haveAccount: "Zaten hesabın var mı?",
      toLogin: "Giriş yap",
      ageConfirm: "{{age}} yaşında ya da daha büyüğüm",
      privacyNote:
        "Adın, soyadın ve e-postan gizli kalır; diğer oyuncular yalnızca karakterini görür.",
    },
    fields: {
      firstName: "Ad",
      lastName: "Soyad",
      email: "E-posta",
      password: "Şifre",
      passwordHint: "En az {{min}} karakter",
    },
    errors: {
      required: "Bu alan zorunlu.",
      invalidEmail: "Geçerli bir e-posta adresi yaz.",
      passwordTooShort: "Şifre en az {{min}} karakter olmalı.",
      tooLong: "En fazla {{max}} karakter yazabilirsin.",
      ageRequired: "Kayıt olmak için en az {{age}} yaşında olmalısın.",
      emailTaken: "Bu e-posta adresiyle zaten bir hesap var.",
      invalidCredentials: "E-posta veya şifre hatalı.",
      network: "Sunucuya ulaşılamadı. Bağlantını kontrol edip tekrar dene.",
      unknown: "Bir şeyler ters gitti, tekrar dene.",
    },
    logout: "Çıkış yap",
  },
  home: {
    greeting: "Merhaba, {{name}}!",
    subtitle: "Giriş yaptın. Karakter oluşturma sıradaki adımda gelecek.",
    layoutInfo: "Ekran: {{width}} px · {{breakpoint}} düzeni · {{columns}} sütun",
    cards: {
      character: { title: "Karakter", body: "Karakter oluşturma Faz 2'de gelecek." },
      tasks: { title: "Tasklar", body: "Task motoru Faz 4'te gelecek." },
      social: { title: "Sosyal", body: "Arkadaşlar ve mesajlar Faz 6'da gelecek." },
    },
  },
  layout: {
    breakpoint: {
      phone: "telefon",
      tablet: "tablet",
      desktop: "masaüstü",
    },
  },
  notFound: {
    title: "Sayfa bulunamadı",
    message: "Bu sayfa yok.",
    backHome: "Ana sayfaya dön",
  },
} as const;

/** Metin ağacının biçimi: aynı anahtarlar, yapraklarda herhangi bir metin. */
export type Messages<T = typeof tr> = {
  -readonly [K in keyof T]: T[K] extends string ? string : Messages<T[K]>;
};

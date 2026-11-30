// Kayıt ve giriş kuralları; sunucu ve istemci aynı sınırları kullanır.

export const PASSWORD_MIN_LENGTH = 8;
/** Çok uzun şifreler özet hesabını gereksiz yavaşlatır. */
export const PASSWORD_MAX_LENGTH = 128;
export const NAME_MAX_LENGTH = 50;
export const EMAIL_MAX_LENGTH = 254;
export const MINIMUM_AGE = 13;

/** Erişim belirteci kısa ömürlüdür; süresi dolunca yenileme belirteciyle sessizce yenilenir. */
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
/** Yenileme belirteci (oturum) süresi; her yenilemede baştan başlar. */
export const SESSION_TTL_DAYS = 30;

/** E-posta adresleri boşlukları kırpılıp küçük harfe çevrilerek saklanır ve karşılaştırılır. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Kaba biçim denetimi: boşluksuz, tek "@", alan adında nokta. Asıl kanıt ileride doğrulama e-postası olacak. */
export function isValidEmail(email: string): boolean {
  return email.length <= EMAIL_MAX_LENGTH && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/** Şifre sıfırlama bağlantısı bu kadar dakika geçerlidir ve bir kez kullanılır (T33). */
export const PASSWORD_RESET_TTL_MINUTES = 30;
/** Aynı hesaba en fazla bu kadar saniyede bir sıfırlama e-postası gönderilir. */
export const PASSWORD_RESET_COOLDOWN_SECONDS = 60;

/**
 * Kullanıcı adı + şifre girişi (Doruk, 2026-11-30): kayıt ekranı yok. Kullanıcı adı karakter adı
 * kurallarına uyar; ilk girişte hesap açılır, sonra aynı ad ve şifreyle girilir. Kolay olsun diye
 * şifre en az 4 karakterdir.
 */
export const PLAYER_PASSWORD_MIN_LENGTH = 4;

/** Kullanıcı adının hesapta saklandığı giriş anahtarı (e-posta sütununu kullanır, gerçek adres değildir). */
export function playerLoginKey(usernameKey: string): string {
  return `${usernameKey}@oyuncu.hayattasim.invalid`;
}

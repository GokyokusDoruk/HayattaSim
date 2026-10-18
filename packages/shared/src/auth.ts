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

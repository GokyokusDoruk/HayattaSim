/**
 * Hız sınırları (architecture §9, görev 8.1, T33). Sayaç hesap başına tutulur; pencere dolunca
 * istek 429 `RATE_LIMITED` ile reddedilir, cevapta pencerenin açılmasına kalan saniye
 * (`retryAfterSeconds`) da gelir. Giriş ve kayıtta adres başına sınır yoktur (Doruk, T33);
 * girişte yalnızca üst üste hatalı şifre sınırı vardır (`LOGIN_MAX_FAILURES`). Sohbet mesajlarının
 * dakikalık sınırı ayrıdır (`MESSAGES_PER_MINUTE`).
 */
export interface RateLimitRule {
  /** Pencere içinde izin verilen istek sayısı. */
  limit: number;
  windowSeconds: number;
}

const MINUTE = 60;
const HOUR = 60 * MINUTE;

export const RATE_LIMITS = {
  /** Arkadaşlık isteği: saatte 20. */
  friendRequest: { limit: 20, windowSeconds: HOUR },
  /** Mesaj şikâyeti: saatte 10. */
  messageReport: { limit: 10, windowSeconds: HOUR },
  /** Hesap silme (şifre denemesi): 15 dakikada 5. */
  deleteAccount: { limit: 5, windowSeconds: 15 * MINUTE },
} as const satisfies Record<string, RateLimitRule>;

export type RateLimitName = keyof typeof RATE_LIMITS;

/**
 * Aynı e-postayla üst üste bu kadar hatalı şifre girilirse giriş `LOGIN_LOCK_MINUTES` dakika
 * kapanır (Doruk, T33). Doğru şifreyle giriş sayacı sıfırlar.
 */
export const LOGIN_MAX_FAILURES = 3;
export const LOGIN_LOCK_MINUTES = 15;

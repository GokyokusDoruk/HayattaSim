/**
 * Hız sınırları (architecture §9, görev 8.1, T33). Pencere dolunca istek 429 `RATE_LIMITED` ile
 * reddedilir; cevapta pencerenin açılmasına kalan saniye (`retryAfterSeconds`) da gelir.
 * Sohbet mesajlarının dakikalık sınırı ayrıdır (`MESSAGES_PER_MINUTE`).
 */
export interface RateLimitRule {
  /** Pencere içinde izin verilen istek sayısı. */
  limit: number;
  windowSeconds: number;
  /** Sayaç kime göre tutulur: istek gelen adres ya da giriş yapmış hesap. */
  by: "ip" | "account";
}

const MINUTE = 60;
const HOUR = 60 * MINUTE;

export const RATE_LIMITS = {
  /** Giriş denemesi: aynı adresten 15 dakikada 10. */
  login: { limit: 10, windowSeconds: 15 * MINUTE, by: "ip" },
  /** Yeni hesap: aynı adresten saatte 5. */
  register: { limit: 5, windowSeconds: HOUR, by: "ip" },
  /** Oturum yenileme: aynı adresten 15 dakikada 60. */
  refresh: { limit: 60, windowSeconds: 15 * MINUTE, by: "ip" },
  /** Arkadaşlık isteği: hesap başına saatte 20. */
  friendRequest: { limit: 20, windowSeconds: HOUR, by: "account" },
  /** Mesaj şikâyeti: hesap başına saatte 10. */
  messageReport: { limit: 10, windowSeconds: HOUR, by: "account" },
  /** Hesap silme (şifre denemesi): hesap başına 15 dakikada 5. */
  deleteAccount: { limit: 5, windowSeconds: 15 * MINUTE, by: "account" },
} as const satisfies Record<string, RateLimitRule>;

export type RateLimitName = keyof typeof RATE_LIMITS;

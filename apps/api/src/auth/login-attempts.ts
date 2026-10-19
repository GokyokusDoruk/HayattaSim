import { HttpException, Inject, Injectable } from "@nestjs/common";
import { LOGIN_LOCK_MINUTES, LOGIN_MAX_FAILURES } from "@hayattasim/shared";
import { Clock } from "../clock/clock.js";
import type { AppConfig } from "../config.js";
import { APP_CONFIG } from "../tokens.js";

const LOCK_MS = LOGIN_LOCK_MINUTES * 60 * 1000;

interface Attempts {
  failures: number;
  lastFailureAt: number;
  lockedUntil: number;
}

/**
 * Üst üste hatalı şifre sayacı (Doruk, T33): aynı e-postayla 3 hatalı şifreden sonra giriş
 * 15 dakika kapanır, doğru şifre de kabul edilmez; süre bitince yeniden denenir. Doğru şifre sayacı
 * sıfırlar; son hatadan 15 dakika geçtiyse eski hatalar unutulur. Kayıtlı olmayan e-postalar da
 * sayılır, böylece cevaptan e-postanın kayıtlı olup olmadığı anlaşılmaz. Sayaçlar bu sunucunun
 * belleğindedir (T33e).
 */
@Injectable()
export class LoginAttempts {
  private readonly attempts = new Map<string, Attempts>();

  constructor(
    @Inject(Clock) private readonly clock: Clock,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  /** Giriş kapalıysa 429 LOGIN_LOCKED fırlatır. */
  assertOpen(email: string): void {
    const entry = this.attempts.get(email);
    const now = this.clock.now().getTime();
    if (!entry || entry.lockedUntil <= now) return;
    const retryAfterSeconds = Math.ceil((entry.lockedUntil - now) / 1000);
    throw new HttpException(
      { statusCode: 429, code: "LOGIN_LOCKED", message: "LOGIN_LOCKED", retryAfterSeconds },
      429,
    );
  }

  failed(email: string): void {
    if (!this.config.rateLimit) return;
    const now = this.clock.now().getTime();
    const previous = this.attempts.get(email);
    const failures =
      previous && previous.lockedUntil <= now && now - previous.lastFailureAt < LOCK_MS
        ? previous.failures + 1
        : 1;
    this.sweep(now);
    this.attempts.set(email, {
      failures: failures >= LOGIN_MAX_FAILURES ? 0 : failures,
      lastFailureAt: now,
      lockedUntil: failures >= LOGIN_MAX_FAILURES ? now + LOCK_MS : 0,
    });
  }

  succeeded(email: string): void {
    this.attempts.delete(email);
  }

  /** Süresi geçmiş kayıtlar arada bir temizlenir. */
  private sweep(now: number): void {
    if (this.attempts.size < 10_000) return;
    for (const [email, entry] of this.attempts) {
      if (entry.lockedUntil <= now && now - entry.lastFailureAt >= LOCK_MS) {
        this.attempts.delete(email);
      }
    }
  }
}

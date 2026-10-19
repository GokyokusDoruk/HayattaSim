import {
  type CanActivate,
  type ExecutionContext,
  HttpException,
  Inject,
  Injectable,
  Module,
  SetMetadata,
  UseGuards,
  applyDecorators,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { RATE_LIMITS, type RateLimitName } from "@hayattasim/shared";
import { Clock } from "../clock/clock.js";
import type { AppConfig } from "../config.js";
import { APP_CONFIG } from "../tokens.js";

const RATE_LIMIT_KEY = "hayattasim:rate-limit";
/** Sayaç tablosu bu kadar büyürse süresi dolan pencereler temizlenir. */
const SWEEP_AT = 10_000;

interface Window {
  count: number;
  resetsAt: number;
}

/**
 * Sabit pencereli sayaç (T33). Sayaçlar bu sunucunun belleğindedir: sunucu yeniden başlayınca
 * sıfırlanır ve birden çok API sunucusu varsa her biri ayrı sayar.
 */
@Injectable()
export class RateLimiter {
  private readonly windows = new Map<string, Window>();

  constructor(
    @Inject(Clock) private readonly clock: Clock,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  /** İsteği sayar; sınır aşıldıysa pencerenin açılmasına kalan saniyeyi, yoksa null döner. */
  hit(name: RateLimitName, subject: string): number | null {
    if (!this.config.rateLimit) return null;
    const rule = RATE_LIMITS[name];
    const now = this.clock.now().getTime();
    const key = `${name}:${subject}`;
    let window = this.windows.get(key);
    if (!window || window.resetsAt <= now) {
      if (this.windows.size >= SWEEP_AT) this.sweep(now);
      window = { count: 0, resetsAt: now + rule.windowSeconds * 1000 };
      this.windows.set(key, window);
    }
    if (window.count >= rule.limit) return Math.ceil((window.resetsAt - now) / 1000);
    window.count += 1;
    return null;
  }

  private sweep(now: number): void {
    for (const [key, window] of this.windows) {
      if (window.resetsAt <= now) this.windows.delete(key);
    }
  }
}

interface LimitedRequest {
  ip?: string;
  accountId?: string;
}

interface LimitedResponse {
  setHeader(name: string, value: string): void;
}

@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(RateLimiter) private readonly limiter: RateLimiter,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const name = this.reflector.get<RateLimitName | undefined>(
      RATE_LIMIT_KEY,
      context.getHandler(),
    );
    if (!name) return true;
    const http = context.switchToHttp();
    const request = http.getRequest<LimitedRequest>();
    // Hesaba göre sayılan uç noktalarda AuthGuard önce çalışır (sınıf düzeyinde).
    const subject = RATE_LIMITS[name].by === "account" ? request.accountId : request.ip;
    const retryAfterSeconds = this.limiter.hit(name, subject ?? "unknown");
    if (retryAfterSeconds === null) return true;
    http.getResponse<LimitedResponse>().setHeader("Retry-After", String(retryAfterSeconds));
    throw new HttpException(
      { statusCode: 429, code: "RATE_LIMITED", message: "RATE_LIMITED", retryAfterSeconds },
      429,
    );
  }
}

/** Uç noktaya `RATE_LIMITS` içindeki kuralı uygular. */
export const RateLimit = (name: RateLimitName) =>
  applyDecorators(SetMetadata(RATE_LIMIT_KEY, name), UseGuards(RateLimitGuard));

@Module({
  providers: [RateLimiter, RateLimitGuard],
  exports: [RateLimiter, RateLimitGuard],
})
export class RateLimitModule {}

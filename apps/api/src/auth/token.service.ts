import { createHash, randomBytes } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import { ACCESS_TOKEN_TTL_SECONDS } from "@hayattasim/shared";
import { jwtVerify, SignJWT } from "jose";
import { Clock } from "../clock/clock.js";
import type { AppConfig } from "../config.js";
import { APP_CONFIG } from "../tokens.js";

const ISSUER = "hayattasim";

/** Kısa ömürlü erişim JWT'si ve rastgele (opak) yenileme belirteci üretir. */
@Injectable()
export class TokenService {
  private readonly key: Uint8Array;

  constructor(
    @Inject(APP_CONFIG) config: AppConfig,
    @Inject(Clock) private readonly clock: Clock,
  ) {
    this.key = new TextEncoder().encode(config.jwtSecret);
  }

  signAccessToken(accountId: string): Promise<string> {
    const now = Math.floor(this.clock.now().getTime() / 1000);
    return new SignJWT({})
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(accountId)
      .setIssuer(ISSUER)
      .setIssuedAt(now)
      .setExpirationTime(now + ACCESS_TOKEN_TTL_SECONDS)
      .sign(this.key);
  }

  /** Geçerliyse hesap kimliğini, değilse (bozuk, süresi dolmuş, başka anahtar) null döner. */
  async verifyAccessToken(token: string): Promise<string | null> {
    try {
      const { payload } = await jwtVerify(token, this.key, {
        issuer: ISSUER,
        algorithms: ["HS256"],
        currentDate: this.clock.now(),
      });
      return payload.sub ?? null;
    } catch {
      return null;
    }
  }

  newRefreshToken(): string {
    return randomBytes(32).toString("base64url");
  }

  /** Veritabanında yenileme belirtecinin kendisi değil, bu özeti saklanır. */
  hashRefreshToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }
}

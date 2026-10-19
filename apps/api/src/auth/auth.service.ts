import { ConflictException, Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import { ACCESS_TOKEN_TTL_SECONDS, SESSION_TTL_DAYS, normalizeEmail } from "@hayattasim/shared";
import { Clock } from "../clock/clock.js";
import type { Account, Language } from "../generated/prisma/client.js";
import { Prisma } from "../generated/prisma/client.js";
import { Database } from "../infra/infra.module.js";
import { LoginAttempts } from "./login-attempts.js";
import { burnPasswordCheck, hashPassword, verifyPassword } from "./password.js";
import { TokenService } from "./token.service.js";

/** Hesap sahibine (yalnızca kendisine) gösterilen özel hesap bilgisi. */
export interface PrivateAccount {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  language: Language;
}

export interface AuthResult {
  account: PrivateAccount;
  accessToken: string;
  accessTokenExpiresIn: number;
  refreshToken: string;
}

export interface RegisterInput {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  language: Language;
}

const SESSION_TTL_MS = SESSION_TTL_DAYS * 24 * 60 * 60 * 1000;

export function toPrivateAccount(account: Account): PrivateAccount {
  const { id, email, firstName, lastName, language } = account;
  return { id, email, firstName, lastName, language };
}

const invalidCredentials = () =>
  new UnauthorizedException({
    statusCode: 401,
    code: "INVALID_CREDENTIALS",
    message: "E-posta veya şifre hatalı.",
  });

const invalidSession = () =>
  new UnauthorizedException({
    statusCode: 401,
    code: "INVALID_SESSION",
    message: "Oturum geçersiz ya da süresi dolmuş.",
  });

@Injectable()
export class AuthService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(TokenService) private readonly tokens: TokenService,
    @Inject(Clock) private readonly clock: Clock,
    @Inject(LoginAttempts) private readonly attempts: LoginAttempts,
  ) {}

  async register(input: RegisterInput): Promise<AuthResult> {
    const passwordHash = await hashPassword(input.password);
    try {
      const account = await this.db.account.create({
        data: {
          email: normalizeEmail(input.email),
          firstName: input.firstName,
          lastName: input.lastName,
          language: input.language,
          passwordHash,
          ageConfirmedAt: this.clock.now(),
        },
      });
      return await this.startSession(account);
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        throw new ConflictException({
          statusCode: 409,
          code: "EMAIL_TAKEN",
          message: "Bu e-posta adresiyle zaten bir hesap var.",
        });
      }
      throw err;
    }
  }

  /** Üst üste 3 hatalı şifreden sonra bu e-postayla giriş 15 dakika kapanır (T33). */
  async login(email: string, password: string): Promise<AuthResult> {
    const normalized = normalizeEmail(email);
    this.attempts.assertOpen(normalized);
    const account = await this.db.account.findUnique({ where: { email: normalized } });
    if (!account) {
      await burnPasswordCheck(password);
      this.attempts.failed(normalized);
      throw invalidCredentials();
    }
    if (!(await verifyPassword(account.passwordHash, password))) {
      this.attempts.failed(normalized);
      throw invalidCredentials();
    }
    this.attempts.succeeded(normalized);
    return this.startSession(account);
  }

  /**
   * Yenileme belirtecini yenisiyle değiştirir (eskisi bir daha kullanılamaz) ve oturum süresini
   * baştan başlatır. Aynı belirteçle eşzamanlı iki istekten yalnızca biri başarılı olur.
   */
  async refresh(refreshToken: string): Promise<AuthResult> {
    const now = this.clock.now();
    const tokenHash = this.tokens.hashRefreshToken(refreshToken);
    const session = await this.db.session.findUnique({
      where: { tokenHash },
      include: { account: true },
    });
    if (!session) throw invalidSession();
    if (session.expiresAt <= now) {
      await this.db.session.deleteMany({ where: { id: session.id } });
      throw invalidSession();
    }

    const next = this.tokens.newRefreshToken();
    const { count } = await this.db.session.updateMany({
      where: { id: session.id, tokenHash },
      data: {
        tokenHash: this.tokens.hashRefreshToken(next),
        expiresAt: new Date(now.getTime() + SESSION_TTL_MS),
        lastUsedAt: now,
      },
    });
    if (count !== 1) throw invalidSession();
    return this.issue(session.account, next);
  }

  /** Bu cihazdaki oturumu kapatır. Belirteç zaten geçersizse de sessizce başarılı sayılır. */
  async logout(refreshToken: string): Promise<void> {
    await this.db.session.deleteMany({
      where: { tokenHash: this.tokens.hashRefreshToken(refreshToken) },
    });
  }

  private async startSession(account: Account): Promise<AuthResult> {
    const now = this.clock.now();
    const refreshToken = this.tokens.newRefreshToken();
    await this.db.session.create({
      data: {
        accountId: account.id,
        tokenHash: this.tokens.hashRefreshToken(refreshToken),
        expiresAt: new Date(now.getTime() + SESSION_TTL_MS),
        createdAt: now,
        lastUsedAt: now,
      },
    });
    return this.issue(account, refreshToken);
  }

  private async issue(account: Account, refreshToken: string): Promise<AuthResult> {
    return {
      account: toPrivateAccount(account),
      accessToken: await this.tokens.signAccessToken(account.id),
      accessTokenExpiresIn: ACCESS_TOKEN_TTL_SECONDS,
      refreshToken,
    };
  }
}

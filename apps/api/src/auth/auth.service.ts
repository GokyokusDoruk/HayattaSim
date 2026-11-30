import { randomBytes, randomUUID } from "node:crypto";
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  PASSWORD_RESET_COOLDOWN_SECONDS,
  PASSWORD_RESET_TTL_MINUTES,
  SESSION_TTL_DAYS,
  characterNameKey,
  normalizeEmail,
  playerLoginKey,
} from "@hayattasim/shared";
import { AccountDeletionService } from "../accounts/account-deletion.service.js";
import { Clock } from "../clock/clock.js";
import type { Account, Language } from "../generated/prisma/client.js";
import { Prisma } from "../generated/prisma/client.js";
import { Database } from "../infra/infra.module.js";
import { Mailer } from "../mail/mailer.js";
import { passwordResetMail } from "../mail/password-reset-mail.js";
import type { AppConfig } from "../config.js";
import { APP_CONFIG } from "../tokens.js";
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
  /** Misafir hesap: çıkışta silinir, sosyal özellikler kapalıdır. */
  isGuest: boolean;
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
  const { id, email, firstName, lastName, language, isGuest } = account;
  return { id, email, firstName, lastName, language, isGuest };
}

const invalidCredentials = () =>
  new UnauthorizedException({
    statusCode: 401,
    code: "INVALID_CREDENTIALS",
    message: "Kullanıcı adı veya şifre hatalı.",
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
    @Inject(Mailer) private readonly mailer: Mailer,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(AccountDeletionService) private readonly deletion: AccountDeletionService,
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

  /**
   * Misafir girişi: yalnızca karakter adı alınır. Hesap, çıkışta ya da `GUEST_IDLE_HOURS` saat
   * kullanılmazsa karakteriyle birlikte silinir. E-posta yer tutucudur, şifre kimseye verilmez.
   * `firstName` karakter adı için saklanır (karakter oluşturma ekranı buradan doldurur).
   */
  async guest(name: string, language: Language): Promise<AuthResult> {
    const account = await this.db.account.create({
      data: {
        email: `guest-${randomUUID()}@guest.invalid`,
        firstName: name,
        lastName: "-",
        language,
        passwordHash: await hashPassword(randomBytes(32).toString("base64url")),
        ageConfirmedAt: this.clock.now(),
        isGuest: true,
      },
    });
    return this.startSession(account);
  }

  /**
   * Kullanıcı adı + şifre girişi (kayıt ekranı yok): bu adla hesap yoksa açılır ve oturum başlar;
   * varsa şifre doğrulanır. Hesap kalıcıdır (misafir hesabı gibi silinmez). Ad büyük/küçük harf
   * duyarsızdır; `firstName` karakter oluşturma ekranını doldurur.
   */
  async enter(username: string, password: string, language: Language): Promise<AuthResult> {
    const key = playerLoginKey(characterNameKey(username));
    this.attempts.assertOpen(key);
    const existing = await this.db.account.findUnique({ where: { email: key } });
    if (existing) {
      if (!(await verifyPassword(existing.passwordHash, password))) {
        this.attempts.failed(key);
        throw invalidCredentials();
      }
      this.attempts.succeeded(key);
      return this.startSession(existing);
    }
    try {
      const account = await this.db.account.create({
        data: {
          email: key,
          firstName: username,
          lastName: "-",
          language,
          passwordHash: await hashPassword(password),
          ageConfirmedAt: this.clock.now(),
        },
      });
      return await this.startSession(account);
    } catch (err) {
      // Aynı ad aynı anda iki kez açılmaya çalışıldıysa kazanan hesaba şifreyle girilir.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        throw invalidCredentials();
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

  /**
   * Şifre sıfırlama bağlantısını e-postaya gönderir (T33). E-posta kayıtlı değilse de aynı cevap
   * döner; böylece cevaptan e-postanın kayıtlı olup olmadığı anlaşılmaz. Aynı hesaba dakikada en
   * fazla bir e-posta gider.
   */
  async requestPasswordReset(email: string): Promise<void> {
    const account = await this.db.account.findUnique({ where: { email: normalizeEmail(email) } });
    if (!account) return;
    const now = this.clock.now();
    const recent = await this.db.passwordResetToken.count({
      where: {
        accountId: account.id,
        createdAt: { gt: new Date(now.getTime() - PASSWORD_RESET_COOLDOWN_SECONDS * 1000) },
      },
    });
    if (recent > 0) return;
    const token = this.tokens.newRefreshToken();
    await this.db.passwordResetToken.create({
      data: {
        accountId: account.id,
        tokenHash: this.tokens.hashRefreshToken(token),
        expiresAt: new Date(now.getTime() + PASSWORD_RESET_TTL_MINUTES * 60 * 1000),
        createdAt: now,
      },
    });
    const link = `${this.config.appUrl}/reset-password?token=${token}`;
    await this.mailer.send(
      passwordResetMail(account.email, account.firstName, link, account.language),
    );
  }

  /**
   * Bağlantıdaki belirteçle yeni şifreyi yazar ve oturum açar. Bütün eski oturumlar kapanır, giriş
   * kilidi (3 hatalı şifre) kalkar; bağlantı bir daha kullanılamaz.
   */
  async resetPassword(token: string, password: string): Promise<AuthResult> {
    const now = this.clock.now();
    const passwordHash = await hashPassword(password);
    const account = await this.db.$transaction(async (tx) => {
      const { count } = await tx.passwordResetToken.updateMany({
        where: {
          tokenHash: this.tokens.hashRefreshToken(token),
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      });
      if (count !== 1) {
        throw new BadRequestException({
          statusCode: 400,
          code: "INVALID_RESET_TOKEN",
          message: "Bağlantı geçersiz ya da süresi dolmuş.",
        });
      }
      const reset = await tx.passwordResetToken.findUniqueOrThrow({
        where: { tokenHash: this.tokens.hashRefreshToken(token) },
      });
      await tx.passwordResetToken.updateMany({
        where: { accountId: reset.accountId, usedAt: null },
        data: { usedAt: now },
      });
      await tx.session.deleteMany({ where: { accountId: reset.accountId } });
      return tx.account.update({ where: { id: reset.accountId }, data: { passwordHash } });
    });
    this.attempts.succeeded(account.email);
    return this.startSession(account);
  }

  /** Bu cihazdaki oturumu kapatır. Belirteç zaten geçersizse de sessizce başarılı sayılır. */
  async logout(refreshToken: string): Promise<void> {
    const tokenHash = this.tokens.hashRefreshToken(refreshToken);
    const session = await this.db.session.findUnique({
      where: { tokenHash },
      select: { account: { select: { id: true, isGuest: true } } },
    });
    // Misafir çıkınca hesabı ve karakteri silinir.
    if (session?.account.isGuest) {
      await this.deletion.purge(session.account.id);
      return;
    }
    await this.db.session.deleteMany({ where: { tokenHash } });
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

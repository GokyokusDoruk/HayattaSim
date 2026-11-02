import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Database } from "../infra/infra.module.js";
import { TokenService } from "./token.service.js";

/** HTTP isteğinin burada kullanılan kısmı. */
interface AuthedRequest {
  headers: { authorization?: string };
  accountId?: string;
  isGuest?: boolean;
}

/**
 * `Authorization: Bearer <erişim belirteci>` başlığını doğrular; hesap kimliğini isteğe ekler.
 * Belirteç 15 dakika geçerlidir; hesap bu sürede silinmişse belirteç de geçersiz sayılır.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(TokenService) private readonly tokens: TokenService,
    @Inject(Database) private readonly db: Database,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const [scheme, token] = (request.headers.authorization ?? "").split(" ");
    const accountId =
      scheme === "Bearer" && token ? await this.tokens.verifyAccessToken(token) : null;
    const account = accountId
      ? await this.db.account.findUnique({ where: { id: accountId }, select: { isGuest: true } })
      : null;
    if (!accountId || !account) {
      throw new UnauthorizedException({
        statusCode: 401,
        code: "UNAUTHORIZED",
        message: "Giriş yapmalısın.",
      });
    }
    request.accountId = accountId;
    request.isGuest = account.isGuest;
    return true;
  }
}

/**
 * Misafir hesapları reddeder (`AuthGuard`'dan sonra çalışır): arkadaşlık, sohbet, takas ve grup
 * taskları kayıtlı oyunculara aittir. 403 `GUEST_NOT_ALLOWED`.
 */
@Injectable()
export class NoGuestGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    if (context.switchToHttp().getRequest<AuthedRequest>().isGuest) {
      throw new ForbiddenException({
        statusCode: 403,
        code: "GUEST_NOT_ALLOWED",
        message: "Bu özellik için kayıt olmalısın.",
      });
    }
    return true;
  }
}

/** AuthGuard'ın doğruladığı hesabın kimliği. */
export const CurrentAccountId = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string =>
    context.switchToHttp().getRequest<AuthedRequest>().accountId!,
);

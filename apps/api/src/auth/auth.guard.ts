import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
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
    if (!accountId || (await this.db.account.count({ where: { id: accountId } })) === 0) {
      throw new UnauthorizedException({
        statusCode: 401,
        code: "UNAUTHORIZED",
        message: "Giriş yapmalısın.",
      });
    }
    request.accountId = accountId;
    return true;
  }
}

/** AuthGuard'ın doğruladığı hesabın kimliği. */
export const CurrentAccountId = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string =>
    context.switchToHttp().getRequest<AuthedRequest>().accountId!,
);
